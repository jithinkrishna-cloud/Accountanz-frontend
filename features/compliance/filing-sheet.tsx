"use client";

import { CalendarClock, CheckCircle2, ExternalLink, History, Loader2, Paperclip, Send, Upload } from "lucide-react";
import { documentFileUrl } from "@/features/documents/services/document-service";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { applyApiError } from "@/lib/form-errors";
import { formatDate, formatINR, humanize } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { StaffPortal } from "@/types/auth";
import { defaultRequestDue, dueText, STATUS_INFO, useFiling, useFilingActions, type FilingDetail, type FilingStatus } from "./compliance";

export function FilingStatusBadge({ status, overdue }: { status: FilingStatus; overdue?: boolean }) {
  if (overdue) {
    const badge = <span className="inline-flex items-center rounded-md bg-red-50 px-2 py-0.5 text-xs font-medium whitespace-nowrap text-red-800 ring-1 ring-red-200 ring-inset dark:bg-red-500/15 dark:text-red-300 dark:ring-red-500/30">Overdue</span>;
    // Keep the badge short; say why it's stuck on a second line.
    if (status !== "waiting_client" && status !== "in_progress") return badge;
    return (
      <span className="inline-flex flex-col items-start gap-0.5">
        {badge}
        <span className="text-muted-foreground text-[11px] whitespace-nowrap">{STATUS_INFO[status].label}</span>
      </span>
    );
  }
  const s = STATUS_INFO[status];
  return <span className={cn("inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", s.tone)}>{s.label}</span>;
}

const today = () => new Date().toISOString().slice(0, 10);
const NONE = "none";

const PROOF_ACCEPT = ".pdf,.png,.jpg,.jpeg,.webp";

/** Proof of filing as a link, or "proof pending" with the reason. */
export function ProofLine({ f, downloadUrl }: { f: Pick<FilingDetail, "proof_document_id" | "proof_file_name" | "proof_pending_reason">; downloadUrl: (id: number) => string }) {
  if (f.proof_document_id) {
    return (
      <a href={downloadUrl(f.proof_document_id)} className="text-primary inline-flex max-w-full items-center gap-1 hover:underline">
        <Paperclip className="size-3.5 shrink-0" aria-hidden /> <span className="truncate">{f.proof_file_name ?? "Download proof"}</span>
      </a>
    );
  }
  return <span className="text-amber-700 dark:text-amber-400">Proof pending{f.proof_pending_reason ? ` · ${f.proof_pending_reason}` : ""}</span>;
}

/**
 * Mark filed: the acknowledgement number is required, and so is either a proof file (uploaded first) or the reason
 * the proof isn't available yet. Nothing is marked filed without evidence or an explicit exception.
 */
function FileForm({ portal, f }: { portal: StaffPortal; f: FilingDetail }) {
  const { file, proof } = useFilingActions(portal, f.id);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [noProof, setNoProof] = useState(false);
  const form = useForm({ defaultValues: { acknowledgement_no: f.acknowledgement_no ?? "", filed_on: today(), amount_paid: "", proof_pending_reason: "" } });
  const submit = form.handleSubmit(async (v, ev) => {
    // Read the input too, in case the browser set the file without a change event (e.g. a restored form).
    const chosen = noProof ? null : (proofFile ?? (ev?.target as HTMLFormElement | undefined)?.querySelector<HTMLInputElement>("input[type=file]")?.files?.[0] ?? null);
    const hasProof = !!f.proof_document_id || !!chosen;
    if (!hasProof && !(noProof && v.proof_pending_reason.trim())) {
      form.setError("proof_pending_reason", { message: noProof ? "Say why the proof isn't available yet" : "Attach the proof, or tick \"Proof not available yet\"" });
      return;
    }
    try {
      if (chosen) await proof.mutateAsync(chosen);
      await file.mutateAsync({
        acknowledgement_no: v.acknowledgement_no.trim(), filed_on: v.filed_on, amount_paid: v.amount_paid ? Number(v.amount_paid) : null,
        proof_pending_reason: hasProof ? null : v.proof_pending_reason.trim(),
      });
      toast.success(`${f.rule_name} marked filed`);
    } catch (err) {
      applyApiError(err, form.setError, ["acknowledgement_no", "filed_on", "amount_paid", "proof_pending_reason"]);
    }
  });
  const e = form.formState.errors;
  const busy = file.isPending || proof.isPending;
  return (
    <form onSubmit={submit} noValidate className="grid gap-3 rounded-xl border p-4">
      <h3 className="text-sm font-medium">Mark as filed</h3>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField id="ack" label="Acknowledgement / ARN no" error={e.acknowledgement_no?.message} className="sm:col-span-2">
          <Input id="ack" className="font-mono" placeholder="e.g. AA3211260123456" aria-invalid={!!e.acknowledgement_no} {...form.register("acknowledgement_no")} />
        </FormField>
        <FormField id="filed_on" label="Filed on" error={e.filed_on?.message}>
          <Input id="filed_on" type="date" max={today()} {...form.register("filed_on")} />
        </FormField>
        <FormField id="amount" label="Amount paid (₹)" hint="Optional" error={e.amount_paid?.message}>
          <Input id="amount" type="number" step="0.01" inputMode="decimal" {...form.register("amount_paid")} />
        </FormField>
        <FormField id="proof-file" label="Proof" hint={f.proof_document_id ? `Attached: ${f.proof_file_name ?? "proof"}. Choose a file to replace it.` : "Acknowledgement PDF, challan or screenshot. Saved to the client's Document Centre."} className="sm:col-span-2">
          <Input id="proof-file" type="file" accept={PROOF_ACCEPT} disabled={noProof} onChange={(ev) => setProofFile(ev.target.files?.[0] ?? null)} />
        </FormField>
        {!f.proof_document_id && (
          <div className="grid gap-2 sm:col-span-2">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="accent-primary size-4" checked={noProof} onChange={(ev) => { setNoProof(ev.target.checked); if (ev.target.checked) setProofFile(null); }} />
              Proof not available yet
            </label>
            {noProof && <Input placeholder="Why? e.g. portal acknowledgement not generated yet" aria-label="Why the proof isn't available yet" {...form.register("proof_pending_reason")} />}
          </div>
        )}
        {e.proof_pending_reason?.message && <p role="alert" className="text-destructive text-xs sm:col-span-2">{e.proof_pending_reason.message}</p>}
      </div>
      <Button type="submit" disabled={busy} className="w-fit">
        {busy ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />} Mark filed
      </Button>
    </form>
  );
}

/** "Waiting on client": send a document request (pre-filled), or just mark it waiting. */
function RequestForm({ portal, f, onDone }: { portal: StaffPortal; f: FilingDetail; onDone: () => void }) {
  const { request, update } = useFilingActions(portal, f.id);
  const [description, setDescription] = useState(`Documents for ${f.rule_name} · ${f.period_label}`);
  const [due, setDue] = useState(defaultRequestDue(f.due_date));
  const send = async () => {
    try {
      await request.mutateAsync({ description: description.trim(), due_date: due || null });
      toast.success("Document request sent to the client");
      onDone();
    } catch (err) {
      applyApiError(err);
    }
  };
  const waitOnly = async () => {
    try {
      await update.mutateAsync({ status: "waiting_client" });
      toast.success("Marked waiting on the client");
      onDone();
    } catch (err) {
      applyApiError(err);
    }
  };
  return (
    <div className="grid gap-3 rounded-xl border p-4">
      <h3 className="text-sm font-medium">Ask the client for documents</h3>
      <FormField id="req-desc" label="What do you need?">
        <Textarea id="req-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
      </FormField>
      <FormField id="req-due" label="Needed by" hint={`Filing due ${formatDate(f.due_date)}. Default is 5 days before.`}>
        <Input id="req-due" type="date" min={today()} value={due} onChange={(e) => setDue(e.target.value)} />
      </FormField>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={request.isPending || description.trim().length < 3} onClick={() => void send()}>
          {request.isPending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />} Send request
        </Button>
        <Button size="sm" variant="ghost" disabled={update.isPending} onClick={() => void waitOnly()}>Mark waiting without a request</Button>
        <Button size="sm" variant="ghost" className="text-muted-foreground" onClick={onDone}>Cancel</Button>
      </div>
    </div>
  );
}

/** Add or replace proof on a filing already marked filed. */
function AddProof({ portal, f }: { portal: StaffPortal; f: FilingDetail }) {
  const { proof } = useFilingActions(portal, f.id);
  return (
    <label className="text-primary inline-flex cursor-pointer items-center gap-1 text-xs font-medium hover:underline">
      {proof.isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />} {f.proof_document_id ? "Replace proof" : "Add proof"}
      <input
        type="file"
        accept={PROOF_ACCEPT}
        className="sr-only"
        disabled={proof.isPending}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void proof.mutateAsync(file).then(() => toast.success("Proof attached"), (err) => applyApiError(err));
          e.target.value = "";
        }}
      />
    </label>
  );
}

function Body({ portal, f }: { portal: StaffPortal; f: FilingDetail }) {
  const { update } = useFilingActions(portal, f.id);
  const [notes, setNotes] = useState(f.notes ?? "");
  const [newDue, setNewDue] = useState("");
  const [reason, setReason] = useState("");
  const [asking, setAsking] = useState(false);
  const open = f.status !== "filed" && f.status !== "not_applicable";

  const change = async (body: Parameters<typeof update.mutateAsync>[0], done: string) => {
    try {
      await update.mutateAsync(body);
      toast.success(done);
    } catch (err) {
      applyApiError(err);
    }
  };

  return (
    <div className="grid gap-6 px-6 py-5">
      <dl className="grid grid-cols-[110px_minmax(0,1fr)] items-center gap-x-4 gap-y-3 text-sm">
        <dt className="text-muted-foreground">Status</dt>
        <dd className="flex flex-wrap items-center gap-2">
          <FilingStatusBadge status={f.status} overdue={f.overdue} />
          {dueText(f) && <span className={cn("text-xs", f.overdue ? "text-red-700 dark:text-red-400" : "text-muted-foreground")}>{dueText(f)}</span>}
        </dd>
        <dt className="text-muted-foreground">Due</dt>
        <dd>
          {formatDate(f.due_date)}
          {f.due_date !== f.original_due_date && <span className="text-muted-foreground text-xs"> · was {formatDate(f.original_due_date)} ({f.due_change_reason})</span>}
        </dd>
        <dt className="text-muted-foreground">Period</dt>
        <dd>{formatDate(f.period_start)} – {formatDate(f.period_end)}</dd>
        <dt className="text-muted-foreground">Filed by</dt>
        <dd>
          <Select value={f.handled_by} onValueChange={(v) => void change({ handled_by: v as "team" | "client" }, v === "client" ? "Marked as filed by the client" : "Our team files this")} disabled={update.isPending}>
            <SelectTrigger size="sm" className="w-48"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="team">Our team</SelectItem>
              <SelectItem value="client">The client</SelectItem>
            </SelectContent>
          </Select>
        </dd>
        {f.handled_by === "team" && (
          <>
            <dt className="text-muted-foreground">Owner</dt>
            <dd>
              <Select value={f.assignee_id ? String(f.assignee_id) : NONE} onValueChange={(v) => void change({ assignee_id: v === NONE ? null : Number(v) }, "Owner updated")} disabled={update.isPending}>
                <SelectTrigger size="sm" className="w-56"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>Unassigned</SelectItem>
                  {f.team.map((m) => <SelectItem key={m.user_id} value={String(m.user_id)}>{m.full_name} · {m.roles.map(humanize).join(", ")}</SelectItem>)}
                </SelectContent>
              </Select>
            </dd>
          </>
        )}
        {f.status === "filed" && (
          <>
            <dt className="text-muted-foreground">Acknowledgement</dt>
            <dd className="font-mono">{f.acknowledgement_no}</dd>
            <dt className="text-muted-foreground">Filed</dt>
            <dd>{f.filed_on ? formatDate(f.filed_on) : "—"}{f.filed_by_name ? ` by ${f.filed_by_name}` : f.handled_by === "client" ? " by the client" : ""}{f.amount_paid != null ? ` · ${formatINR(f.amount_paid)} paid` : ""}</dd>
            <dt className="text-muted-foreground">Proof</dt>
            <dd className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <ProofLine f={f} downloadUrl={(id) => documentFileUrl.download(portal, id)} />
              <AddProof portal={portal} f={f} />
            </dd>
          </>
        )}
        {f.request_id && (
          <>
            <dt className="text-muted-foreground">Documents</dt>
            <dd className="text-sm">
              <span className="block">{f.request_description}</span>
              <span className={cn("text-xs", f.request_status === "open" ? "text-amber-700 dark:text-amber-400" : "text-muted-foreground")}>
                {f.request_status === "open" ? `Asked for by ${f.request_due_date ? formatDate(f.request_due_date) : "—"} · waiting` : f.request_status === "fulfilled" ? "Received" : "Request cancelled"}
              </span>
              <Link href={`/${portal}/documents`} className="text-primary ml-2 inline-flex items-center gap-0.5 text-xs hover:underline"><ExternalLink className="size-3" /> Document requests</Link>
            </dd>
          </>
        )}
      </dl>

      {open && !asking && (
        <div className="flex flex-wrap gap-2">
          {f.status !== "in_progress" && <Button size="sm" variant="outline" disabled={update.isPending} onClick={() => void change({ status: "in_progress" }, "Marked in progress")}>Start working</Button>}
          {!(f.request_id && f.request_status === "open") && <Button size="sm" variant="outline" onClick={() => setAsking(true)}>{f.status === "waiting_client" ? "Request documents" : "Waiting on client"}</Button>}
          <Button size="sm" variant="ghost" className="text-muted-foreground" disabled={update.isPending} onClick={() => void change({ status: "not_applicable", notes: notes.trim() || null }, "Marked not applicable")}>Not applicable</Button>
        </div>
      )}
      {open && asking && <RequestForm portal={portal} f={f} onDone={() => setAsking(false)} />}
      {!open && (
        <Button size="sm" variant="outline" className="w-fit" disabled={update.isPending} onClick={() => void change({ status: "in_progress" }, "Reopened")}>Reopen</Button>
      )}

      {open && <FileForm portal={portal} f={f} />}

      <div className="grid gap-2">
        <label htmlFor="filing-notes" className="text-sm font-medium">Notes</label>
        <Textarea id="filing-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Anything the team should know. Required when marking not applicable." />
        {notes !== (f.notes ?? "") && <Button size="sm" variant="outline" className="w-fit" disabled={update.isPending} onClick={() => void change({ notes: notes.trim() || null }, "Notes saved")}>Save notes</Button>}
      </div>

      {open && (
        <details className="rounded-xl border p-4 text-sm">
          <summary className="flex cursor-pointer items-center gap-2 font-medium"><CalendarClock className="size-4" aria-hidden /> Change the due date</summary>
          <p className="text-muted-foreground mt-2 text-xs">Use when the government extends a deadline. The original date is kept.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <FormField id="new-due" label="New due date"><Input id="new-due" type="date" value={newDue} onChange={(e) => setNewDue(e.target.value)} /></FormField>
            <FormField id="due-reason" label="Reason"><Input id="due-reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. CBIC notification 12/2026" /></FormField>
          </div>
          <Button size="sm" className="mt-3" disabled={!newDue || update.isPending} onClick={() => void change({ due_date: newDue, due_change_reason: reason.trim() || null }, "Due date changed")}>Save due date</Button>
        </details>
      )}

      {f.history.length > 0 && (
        <section>
          <h3 className="mb-2 flex items-center gap-1.5 text-sm font-medium"><History className="size-4" aria-hidden /> History</h3>
          <ul className="grid gap-2 text-xs">
            {f.history.map((h, i) => (
              <li key={i} className="text-muted-foreground"><span className="text-foreground">{h.details ?? h.action}</span> · {h.actor_email ?? "system"} · {formatDate(h.created_at.slice(0, 10))}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export function FilingSheet({ portal, id, onClose }: { portal: StaffPortal; id: number | null; onClose: () => void }) {
  const q = useFiling(portal, id);
  const f = q.data;
  return (
    <Sheet open={id !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full gap-0 overflow-y-auto p-0 sm:max-w-xl">
        <SheetHeader className="gap-1 border-b px-6 py-5">
          <SheetTitle className="pr-8 text-lg">{f ? `${f.rule_name} · ${f.period_label}` : "Filing"}</SheetTitle>
          <SheetDescription>
            {f ? (
              <>
                <Link href={`/${portal === "admin" ? "admin/clients" : "team/clients"}/${f.client_id}`} className="text-primary hover:underline">{f.client_name}</Link>
                {f.authority_label ? ` · ${f.authority_label}` : ""}
                {f.rule_description && <span className="mt-1 block">{f.rule_description}</span>}
              </>
            ) : "Loading…"}
          </SheetDescription>
        </SheetHeader>
        {q.isLoading || !f ? <div className="space-y-3 p-6"><Skeleton className="h-24 w-full" /><Skeleton className="h-40 w-full" /></div> : <Body key={`${f.id}-${f.status}-${f.due_date}`} portal={portal} f={f} />}
      </SheetContent>
    </Sheet>
  );
}
