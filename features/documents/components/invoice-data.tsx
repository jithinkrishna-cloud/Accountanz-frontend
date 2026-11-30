"use client";

import { AlertTriangle, CheckCircle2, Download, ExternalLink, Info, Loader2, OctagonAlert, RotateCcw, ScanText, Trash2 } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { DataTable, type Column } from "@/components/shared/data-table";
import { FilterSelect } from "@/components/shared/filter-select";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { applyApiError } from "@/lib/form-errors";
import { formatDate, formatINR, formatPeriod } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { StaffPortal } from "@/types/auth";
import { useExtraction, useExtractionActions, useExtractions } from "../hooks/use-documents";
import { documentFileUrl } from "../services/document-service";
import { CATEGORY_LABELS, type Extraction, type ExtractionCheck, type ExtractionStatus, type ExtractionUpdate } from "../types/document.types";

/*
 * Invoice data read by OCR. Purchase bills and sales invoices are read automatically when uploaded; a bookkeeper
 * checks the fields against the file, corrects them and verifies. Verified invoices export as CSV for JournL.
 */

const STATUS: Record<ExtractionStatus, { label: string; tone: string }> = {
  queued: { label: "Reading…", tone: "bg-muted text-muted-foreground ring-border" },
  processing: { label: "Reading…", tone: "bg-muted text-muted-foreground ring-border" },
  ready: { label: "To check", tone: "bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30" },
  verified: { label: "Verified", tone: "bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30" },
  failed: { label: "Couldn't read", tone: "bg-red-50 text-red-800 ring-red-200 dark:bg-red-500/15 dark:text-red-300 dark:ring-red-500/30" },
  discarded: { label: "Discarded", tone: "bg-muted text-muted-foreground ring-border" },
};

export function InvoiceStatusBadge({ status, className }: { status: ExtractionStatus; className?: string }) {
  const s = STATUS[status];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", s.tone, className)}>
      {(status === "queued" || status === "processing") && <Loader2 className="size-3 animate-spin" aria-hidden />}
      {s.label}
    </span>
  );
}

/** Status column / chip that opens the review panel. */
export function InvoiceCell({ status, onOpen }: { status: ExtractionStatus | null; onOpen: () => void }) {
  if (!status) {
    return (
      <button type="button" onClick={onOpen} className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-xs">
        <ScanText className="size-3.5" aria-hidden /> Read
      </button>
    );
  }
  return <button type="button" onClick={onOpen} className="rounded-md focus-visible:ring-2 focus-visible:outline-none" aria-label="Open invoice data"><InvoiceStatusBadge status={status} /></button>;
}

const CHECK_STYLE: Record<ExtractionCheck["level"], { icon: typeof Info; tone: string }> = {
  error: { icon: OctagonAlert, tone: "border-red-500/30 bg-red-500/10 text-red-800 dark:text-red-300" },
  warning: { icon: AlertTriangle, tone: "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300" },
  info: { icon: Info, tone: "border-sky-500/30 bg-sky-500/10 text-sky-800 dark:text-sky-300" },
};

function Checks({ checks }: { checks: ExtractionCheck[] }) {
  if (!checks.length) {
    return (
      <p className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-800 dark:text-emerald-300">
        <CheckCircle2 className="size-4 shrink-0" aria-hidden /> No problems found. Compare with the file and verify.
      </p>
    );
  }
  return (
    <ul className="grid gap-2">
      {checks.map((c, i) => {
        const { icon: Icon, tone } = CHECK_STYLE[c.level];
        return (
          <li key={i} className={cn("flex items-start gap-2 rounded-lg border px-3 py-2 text-sm", tone)}>
            <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>{c.message}</span>
          </li>
        );
      })}
    </ul>
  );
}

type FormValues = Record<keyof ExtractionUpdate, string>;
const FIELDS: { name: keyof ExtractionUpdate; label: string; type?: string; mono?: boolean; wide?: boolean }[] = [
  { name: "party_name", label: "Party", wide: true },
  { name: "party_gstin", label: "Party GSTIN", mono: true },
  { name: "voucher_type", label: "Voucher type" },
  { name: "invoice_number", label: "Invoice no", mono: true },
  { name: "invoice_date", label: "Invoice date", type: "date" },
  { name: "taxable_amount", label: "Taxable value (₹)", type: "number" },
  { name: "gst_rate", label: "GST rate (%)", type: "number" },
  { name: "gst_amount", label: "GST amount (₹)", type: "number" },
  { name: "total_amount", label: "Total (₹)", type: "number" },
  { name: "suggested_ledger", label: "Ledger" },
  { name: "suggested_group", label: "Group" },
];
const NUMERIC = new Set(["taxable_amount", "gst_rate", "gst_amount", "total_amount"]);
const toForm = (x: Extraction) => Object.fromEntries(FIELDS.map((f) => [f.name, x[f.name] == null ? "" : String(x[f.name])])) as FormValues;

function ExtractionForm({ portal, x }: { portal: StaffPortal; x: Extraction }) {
  const actions = useExtractionActions(portal, x.document_id);
  const form = useForm<FormValues>({ values: toForm(x) });
  const editable = x.status === "ready" || x.status === "verified";
  const errorFields = new Set(x.checks.filter((c) => c.level === "error" && c.field).map((c) => c.field));

  /** Saves only what changed; returns false on a validation error. */
  const saveChanges = async (v: FormValues) => {
    const before = toForm(x);
    const body: Record<string, string | number | null> = {};
    for (const f of FIELDS) {
      if (v[f.name] === before[f.name]) continue;
      const raw = v[f.name].trim();
      body[f.name] = raw === "" ? null : NUMERIC.has(f.name) ? Number(raw) : raw;
    }
    if (!Object.keys(body).length) return true;
    try {
      await actions.update.mutateAsync(body as ExtractionUpdate);
      return true;
    } catch (err) {
      applyApiError(err, form.setError, FIELDS.map((f) => f.name));
      return false;
    }
  };
  const save = form.handleSubmit(async (v) => {
    if (await saveChanges(v)) toast.success("Invoice data saved");
  });
  const verify = form.handleSubmit(async (v) => {
    if (!(await saveChanges(v))) return;
    try {
      await actions.verify.mutateAsync();
      toast.success("Invoice verified");
    } catch (err) {
      applyApiError(err, form.setError, FIELDS.map((f) => f.name));
    }
  });
  const rerun = async () => {
    if (editable && !window.confirm("Read this file again? Any corrections you made will be replaced.")) return;
    try {
      await actions.read.mutateAsync();
      toast.success("Reading the file again");
    } catch (err) {
      applyApiError(err);
    }
  };
  const discard = async () => {
    try {
      await actions.discard.mutateAsync();
      toast.success("Marked as not an invoice");
    } catch (err) {
      applyApiError(err);
    }
  };
  const busy = actions.update.isPending || actions.verify.isPending;

  return (
    <>
      <div className="grid gap-6 px-6 py-5">
        {(x.status === "queued" || x.status === "processing") && (
          <div className="bg-muted/40 flex items-center gap-3 rounded-xl border p-4 text-sm">
            <Loader2 className="text-muted-foreground size-5 animate-spin" aria-hidden />
            <div>
              <p className="font-medium">Reading the invoice…</p>
              <p className="text-muted-foreground text-xs">Usually under a minute. This panel updates by itself.</p>
            </div>
          </div>
        )}
        {x.status === "failed" && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-800 dark:text-red-300">
            <p className="font-medium">Couldn&apos;t read this file</p>
            {x.error_message && <p className="mt-0.5 text-xs">{x.error_message}</p>}
          </div>
        )}
        {x.status === "discarded" && <p className="bg-muted/40 text-muted-foreground rounded-xl border p-4 text-sm">Marked as not an invoice. Read it again if that was a mistake.</p>}

        {editable && (
          <>
            <section className="grid gap-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium">Checks</h3>
                {x.confidence != null && <span className="text-muted-foreground text-xs">Read with {Math.round(x.confidence)}% confidence</span>}
              </div>
              <Checks checks={x.checks} />
            </section>

            <form id="extraction-form" onSubmit={save} noValidate className="grid gap-4 sm:grid-cols-2">
              {FIELDS.map((f) => {
                const err = form.formState.errors[f.name]?.message;
                return (
                  <FormField key={f.name} id={`x-${f.name}`} label={f.label} error={err} className={f.wide ? "sm:col-span-2" : undefined}>
                    <Input
                      id={`x-${f.name}`}
                      type={f.type}
                      step={f.type === "number" ? "0.01" : undefined}
                      inputMode={f.type === "number" ? "decimal" : undefined}
                      className={cn(f.mono && "font-mono uppercase placeholder:normal-case", errorFields.has(f.name) && "border-red-500")}
                      placeholder="Not read"
                      aria-invalid={!!err || errorFields.has(f.name)}
                      {...form.register(f.name)}
                    />
                  </FormField>
                );
              })}
            </form>

            {!!x.line_items?.length && (
              <section>
                <h3 className="mb-2 text-sm font-medium">Items on the invoice</h3>
                <div className="overflow-x-auto rounded-lg border">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/40 text-muted-foreground text-xs">
                      <tr><th className="px-3 py-2 text-left font-medium">Item</th><th className="px-3 py-2 text-right font-medium">Qty</th><th className="px-3 py-2 text-right font-medium">Rate</th><th className="px-3 py-2 text-right font-medium">Amount</th></tr>
                    </thead>
                    <tbody className="divide-y">
                      {x.line_items.map((l, i) => (
                        <tr key={i}>
                          <td className="px-3 py-2">{l.description ?? "—"}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{l.quantity ?? "—"}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{l.rate != null ? formatINR(l.rate) : "—"}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{l.amount != null ? formatINR(l.amount) : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {x.status === "verified" && (
              <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
                <CheckCircle2 className="size-3.5 text-emerald-600" aria-hidden /> Verified by {x.verified_by_name ?? "someone"}{x.verified_at ? ` on ${formatDate(x.verified_at.slice(0, 10))}` : ""}. Changing a field sends it back for verification.
              </p>
            )}
          </>
        )}
      </div>

      <SheetFooter className="mt-auto flex-row flex-wrap items-center justify-between gap-2 border-t px-6 py-4">
        <div className="flex gap-1">
          <Button type="button" variant="ghost" size="sm" disabled={actions.read.isPending || x.status === "queued" || x.status === "processing"} onClick={() => void rerun()}>
            <RotateCcw className="size-4" /> Read again
          </Button>
          {x.status !== "discarded" && x.status !== "queued" && x.status !== "processing" && (
            <Button type="button" variant="ghost" size="sm" className="text-muted-foreground" disabled={actions.discard.isPending} onClick={() => void discard()}>
              <Trash2 className="size-4" /> Not an invoice
            </Button>
          )}
        </div>
        {editable && (
          <div className="flex gap-2">
            <Button type="submit" form="extraction-form" variant="outline" disabled={busy}>Save</Button>
            {x.status === "ready" && (
              <Button type="button" disabled={busy} onClick={() => void verify()}>
                {busy ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />} Verify
              </Button>
            )}
          </div>
        )}
      </SheetFooter>
    </>
  );
}

/** Review panel for one document's invoice data (or a prompt to read it). */
export function InvoiceDataSheet({ portal, documentId, onClose }: { portal: StaffPortal; documentId: number | null; onClose: () => void }) {
  const q = useExtraction(portal, documentId);
  const read = useExtractionActions(portal, documentId ?? 0).read;
  const x = q.data?.extraction;
  return (
    <Sheet open={documentId !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full gap-0 overflow-y-auto p-0 sm:max-w-2xl">
        <SheetHeader className="gap-1 border-b px-6 py-5">
          <div className="flex flex-wrap items-center gap-2 pr-8">
            <SheetTitle className="text-lg">Invoice data</SheetTitle>
            {x && <InvoiceStatusBadge status={x.status} />}
          </div>
          <SheetDescription className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="truncate">{x?.file_name ?? "Document"}</span>
            {x && <span>{CATEGORY_LABELS[x.category]}{x.period ? ` · ${formatPeriod(x.period)}` : ""}</span>}
            {documentId !== null && (
              <a href={documentFileUrl.view(portal, documentId)} target="_blank" rel="noreferrer" className="text-primary inline-flex items-center gap-1 hover:underline">
                Open file <ExternalLink className="size-3.5" aria-hidden />
              </a>
            )}
          </SheetDescription>
        </SheetHeader>
        {q.isLoading || !q.data ? (
          <div className="space-y-3 p-6"><Skeleton className="h-16 w-full" /><Skeleton className="h-48 w-full" /></div>
        ) : x ? (
          <ExtractionForm key={`${x.id}-${x.updated_at}-${x.status}`} portal={portal} x={x} />
        ) : (
          <div className="grid gap-3 p-6 text-sm">
            <p className="text-muted-foreground">
              {q.data.configured
                ? "This file hasn't been read. Purchase bills and sales invoices are read automatically when uploaded; other files can be read on request."
                : "Invoice reading isn't set up on this server."}
            </p>
            {q.data.configured && (
              <Button
                className="w-fit"
                disabled={read.isPending}
                onClick={() => void read.mutateAsync().then(() => toast.success("Reading the file"), (err) => applyApiError(err))}
              >
                <ScanText className="size-4" /> Read invoice
              </Button>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

/** One client's invoices for review, with the CSV export of verified ones. */
export function ClientInvoices({ portal, clientId }: { portal: StaffPortal; clientId: number }) {
  const [period, setPeriod] = useState<string>();
  const [status, setStatus] = useState<ExtractionStatus>();
  const [open, setOpen] = useState<number | null>(null);
  const all = useExtractions(portal, { client_id: clientId, period });
  const items = all.data?.items.filter((x) => !status || x.status === status || (status === "queued" && x.status === "processing"));
  const periods = [...new Set((all.data?.items ?? []).flatMap((x) => [x.period, x.invoice_date?.slice(0, 7)]).filter(Boolean) as string[])].sort().reverse();
  const counts = (s: ExtractionStatus) => all.data?.items.filter((x) => x.status === s).length ?? 0;
  const verified = counts("verified");

  const columns: Column<Extraction>[] = [
    {
      key: "invoice",
      header: "Invoice",
      cell: (x) => (
        <button type="button" onClick={() => setOpen(x.document_id)} className="max-w-64 text-left">
          <span className="text-primary block truncate font-medium hover:underline">{x.party_name ?? x.file_name}</span>
          <span className="text-muted-foreground block truncate text-xs">{x.invoice_number ? `#${x.invoice_number}` : x.file_name}</span>
        </button>
      ),
    },
    { key: "date", header: "Date", hideOnMobile: true, cell: (x) => (x.invoice_date ? formatDate(x.invoice_date) : "—") },
    { key: "total", header: "Total", className: "text-right", cell: (x) => <span className="tabular-nums">{x.total_amount != null ? formatINR(x.total_amount) : "—"}</span> },
    {
      key: "checks",
      header: "Checks",
      hideOnMobile: true,
      cell: (x) => {
        const errors = x.checks.filter((c) => c.level === "error").length;
        const warnings = x.checks.filter((c) => c.level === "warning").length;
        if (x.status !== "ready" && x.status !== "verified") return <span className="text-muted-foreground">—</span>;
        if (!errors && !warnings) return <span className="text-xs text-emerald-700 dark:text-emerald-400">All clear</span>;
        return (
          <span className="text-xs">
            {errors > 0 && <span className="text-red-700 dark:text-red-400">{errors} to fix</span>}
            {errors > 0 && warnings > 0 && " · "}
            {warnings > 0 && <span className="text-amber-700 dark:text-amber-400">{warnings} to look at</span>}
          </span>
        );
      },
    },
    { key: "status", header: "Status", cell: (x) => <InvoiceStatusBadge status={x.status} /> },
  ];

  return (
    <section className="bg-card rounded-xl border shadow-xs">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b px-5 py-4">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-medium"><ScanText className="size-4" aria-hidden /> Invoices</h2>
          <p className="text-muted-foreground text-xs">
            Purchase bills and sales invoices are read automatically. Check each one against the file and verify it; verified invoices export for JournL.
          </p>
        </div>
        <Button asChild variant="outline" size="sm" className={cn(!verified && "pointer-events-none opacity-50")}>
          <a href={documentFileUrl.invoicesCsv(portal, clientId, period)} download aria-disabled={!verified}>
            <Download className="size-4" /> Export verified{verified ? ` (${verified})` : ""}
          </a>
        </Button>
      </header>
      <div className="flex flex-col flex-wrap gap-3 border-b p-4 sm:flex-row sm:items-center">
        <FilterSelect allLabel="All months" value={period} onChange={setPeriod} options={periods.map((p) => ({ value: p, label: formatPeriod(p) }))} />
        <FilterSelect
          allLabel="All statuses"
          value={status}
          onChange={(v) => setStatus(v as ExtractionStatus | undefined)}
          options={(["ready", "verified", "failed", "queued", "discarded"] as const).map((s) => ({ value: s, label: `${STATUS[s].label}${s === "queued" ? "" : ` (${counts(s)})`}` }))}
        />
        {counts("ready") > 0 && <p className="text-sm text-amber-700 sm:ml-auto dark:text-amber-400">{counts("ready")} waiting to be checked</p>}
      </div>
      {all.data && !all.data.configured ? (
        <p className="text-muted-foreground p-5 text-sm">Invoice reading isn&apos;t set up on this server (OCR_BASE_URL / OCR_API_KEY).</p>
      ) : (
        <DataTable
          columns={columns}
          rows={items}
          rowKey={(x) => x.id}
          isLoading={all.isLoading}
          error={all.error}
          onRetry={() => void all.refetch()}
          empty={{ title: status || period ? "No invoices match" : "No invoices read yet", description: status || period ? undefined : "Upload a purchase bill or sales invoice (PDF or image) and it's read automatically." }}
        />
      )}
      <InvoiceDataSheet portal={portal} documentId={open} onClose={() => setOpen(null)} />
    </section>
  );
}
