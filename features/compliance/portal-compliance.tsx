"use client";

import { CheckCircle2, ChevronRight, Loader2, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { CompanyGate } from "@/features/client-portal/components/company-gate";
import { applyApiError } from "@/lib/form-errors";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { dueText, usePortalCompliance, usePortalFile, type Filing } from "./compliance";
import { FilingStatusBadge, ProofLine } from "./filing-sheet";

const today = () => new Date().toISOString().slice(0, 10);

/** A company owner records a filing they handle themselves: acknowledgement plus the proof (or why it's not available yet). */
function RecordDialog({ f, onClose }: { f: Filing | null; onClose: () => void }) {
  const { file, proof } = usePortalFile();
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [noProof, setNoProof] = useState(false);
  const form = useForm({ values: { acknowledgement_no: "", filed_on: today(), proof_pending_reason: "" } });
  const close = () => {
    setProofFile(null);
    setNoProof(false);
    onClose();
  };
  const submit = form.handleSubmit(async (v, ev) => {
    if (!f) return;
    const chosen = noProof ? null : (proofFile ?? (ev?.target as HTMLFormElement | undefined)?.querySelector<HTMLInputElement>("input[type=file]")?.files?.[0] ?? null);
    if (!chosen && !(noProof && v.proof_pending_reason.trim())) {
      form.setError("proof_pending_reason", { message: noProof ? "Say why the proof isn't available yet" : "Attach the acknowledgement, or tick \"Not available yet\"" });
      return;
    }
    try {
      if (chosen) await proof.mutateAsync({ id: f.id, file: chosen });
      await file.mutateAsync({ id: f.id, acknowledgement_no: v.acknowledgement_no.trim(), filed_on: v.filed_on, proof_pending_reason: chosen ? null : v.proof_pending_reason.trim() });
      toast.success(`${f.rule_name} recorded as filed`);
      close();
    } catch (err) {
      applyApiError(err, form.setError, ["acknowledgement_no", "filed_on", "proof_pending_reason"]);
    }
  });
  const e = form.formState.errors;
  const busy = file.isPending || proof.isPending;
  return (
    <Dialog open={!!f} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Record {f?.rule_name} as filed</DialogTitle>
          <DialogDescription>{f?.period_label} · enter the acknowledgement from the government portal so your accounting team can see it.</DialogDescription>
        </DialogHeader>
        <form id="record-form" onSubmit={submit} noValidate className="grid gap-3">
          <FormField id="p-ack" label="Acknowledgement / ARN number" error={e.acknowledgement_no?.message}>
            <Input id="p-ack" className="font-mono" {...form.register("acknowledgement_no")} />
          </FormField>
          <FormField id="p-date" label="Filed on" error={e.filed_on?.message}>
            <Input id="p-date" type="date" max={today()} {...form.register("filed_on")} />
          </FormField>
          <FormField id="p-proof" label="Acknowledgement file" hint="PDF or image from the portal. Saved in your Document Centre under Compliance.">
            <Input id="p-proof" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" disabled={noProof} onChange={(ev) => setProofFile(ev.target.files?.[0] ?? null)} />
          </FormField>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="accent-primary size-4" checked={noProof} onChange={(ev) => { setNoProof(ev.target.checked); if (ev.target.checked) setProofFile(null); }} />
            Not available yet
          </label>
          {noProof && <Input placeholder="Why? e.g. will download it tomorrow" aria-label="Why the proof isn't available yet" {...form.register("proof_pending_reason")} />}
          {e.proof_pending_reason?.message && <p role="alert" className="text-destructive text-xs">{e.proof_pending_reason.message}</p>}
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={close}>Cancel</Button>
          <Button type="submit" form="record-form" disabled={busy}>{busy && <Loader2 className="size-4 animate-spin" />} Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Row({ f, canRecord, onRecord }: { f: Filing; canRecord: boolean; onRecord: () => void }) {
  return (
    <li className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
      <div className="min-w-0 flex-1">
        <p className="font-medium">{f.rule_name} <span className="text-muted-foreground font-normal">· {f.period_label}</span></p>
        <p className="text-muted-foreground text-xs">
          {f.status === "filed"
            ? <>Filed {f.filed_on ? formatDate(f.filed_on) : ""} · <span className="font-mono">{f.acknowledgement_no}</span> · <ProofLine f={f} downloadUrl={(id) => `/api/app/documents/${id}/file`} /></>
            : <>Due {formatDate(f.due_date)}{dueText(f) ? ` · ${dueText(f)}` : ""} · {f.handled_by === "client" ? "You file this" : "Your accounting team files this"}</>}
        </p>
      </div>
      {canRecord && f.handled_by === "client" && f.status !== "filed" && <Button size="sm" variant="outline" onClick={onRecord}>I&apos;ve filed this</Button>}
      <FilingStatusBadge status={f.status} overdue={f.overdue} />
    </li>
  );
}

function Body({ isOwner }: { isOwner: boolean }) {
  const q = usePortalCompliance();
  const [recording, setRecording] = useState<Filing | null>(null);
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  if (q.isLoading || !q.data) return <Skeleton className="h-64 w-full rounded-xl" />;
  const items = q.data.items;
  const open = items.filter((f) => f.status !== "filed");
  const filed = items.filter((f) => f.status === "filed");
  const overdue = open.filter((f) => f.overdue).length;
  const yours = open.filter((f) => f.handled_by === "client").length;

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="bg-card rounded-xl border p-4 shadow-xs"><p className="text-2xl font-semibold tabular-nums">{open.length}</p><p className="text-muted-foreground text-xs">Coming up (next 90 days)</p></div>
        <div className={cn("bg-card rounded-xl border p-4 shadow-xs", overdue > 0 && "border-red-500/40")}><p className={cn("text-2xl font-semibold tabular-nums", overdue > 0 && "text-red-700 dark:text-red-400")}>{overdue}</p><p className="text-muted-foreground text-xs">Overdue</p></div>
        <div className="bg-card rounded-xl border p-4 shadow-xs"><p className="text-2xl font-semibold tabular-nums">{filed.length}</p><p className="text-muted-foreground text-xs">Filed (last 6 months)</p></div>
      </div>
      {yours > 0 && <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">{yours} filing{yours === 1 ? " is" : "s are"} yours to file. Once done, record the acknowledgement so we can keep your records complete.</p>}
      <section className="bg-card rounded-xl border shadow-xs">
        <header className="border-b px-5 py-3"><h2 className="font-medium">Coming up</h2></header>
        {open.length === 0 ? <EmptyState title="Nothing due in the next 90 days" /> : <ul className="divide-y">{open.map((f) => <Row key={f.id} f={f} canRecord={isOwner} onRecord={() => setRecording(f)} />)}</ul>}
      </section>
      <section className="bg-card rounded-xl border shadow-xs">
        <header className="flex items-center gap-2 border-b px-5 py-3"><CheckCircle2 className="size-4 text-emerald-600" aria-hidden /><h2 className="font-medium">Filed</h2></header>
        {filed.length === 0 ? <p className="text-muted-foreground p-5 text-sm">Filed returns appear here with their acknowledgement numbers.</p> : <ul className="divide-y">{filed.map((f) => <Row key={f.id} f={f} canRecord={false} onRecord={() => undefined} />)}</ul>}
      </section>
      <RecordDialog f={recording} onClose={() => setRecording(null)} />
    </div>
  );
}

export function PortalCompliance() {
  return (
    <CompanyGate>
      {(company) => (
        <>
          <PageHeader title="Compliance" description="Your GST, TDS, payroll, income tax and ROC deadlines, and proof of every filing." />
          <p className="text-muted-foreground -mt-2 mb-4 flex items-center gap-1.5 text-xs"><ShieldCheck className="size-3.5" aria-hidden /> Your accounting team tracks every deadline and records each acknowledgement.</p>
          <Body isOwner={company.role === "owner"} />
        </>
      )}
    </CompanyGate>
  );
}

/** Dashboard card: the next deadlines and anything overdue. */
export function UpcomingDeadlines() {
  const q = usePortalCompliance();
  const open = (q.data?.items ?? []).filter((f) => f.status !== "filed");
  const overdue = open.filter((f) => f.overdue).length;
  return (
    <section className="bg-card rounded-xl border shadow-xs">
      <header className="flex items-center justify-between gap-3 px-5 pt-4 pb-2">
        <h2 className="flex items-center gap-1.5 font-medium"><ShieldCheck className="size-4" aria-hidden /> Upcoming deadlines</h2>
        <Link href="/app/compliance" className="text-primary inline-flex items-center gap-0.5 text-sm font-medium hover:underline">All <ChevronRight className="size-4" aria-hidden /></Link>
      </header>
      {!q.data ? (
        <div className="space-y-2 px-5 pb-5">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-9 w-full" />)}</div>
      ) : open.length === 0 ? (
        <p className="text-muted-foreground px-5 pb-5 text-sm">Nothing due in the next 90 days.</p>
      ) : (
        <>
          {overdue > 0 && <p className="mx-5 mb-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-800 dark:text-red-300">{overdue} filing{overdue === 1 ? " is" : "s are"} overdue. Your team is on it.</p>}
          <ul className="divide-y border-t">
            {open.slice(0, 4).map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{f.rule_name} <span className="text-muted-foreground font-normal">· {f.period_label}</span></span>
                  <span className={cn("block text-xs", f.overdue ? "text-red-700 dark:text-red-400" : "text-muted-foreground")}>{dueText(f) ?? ""} · {f.handled_by === "client" ? "you file this" : "your team files this"}</span>
                </span>
                <span className="text-muted-foreground shrink-0 text-xs">{formatDate(f.due_date)}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
