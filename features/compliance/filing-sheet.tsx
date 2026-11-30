"use client";

import { CalendarClock, CheckCircle2, ExternalLink, History, Loader2 } from "lucide-react";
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
import { dueText, STATUS_INFO, useFiling, useFilingActions, type FilingDetail, type FilingStatus } from "./compliance";

export function FilingStatusBadge({ status, overdue }: { status: FilingStatus; overdue?: boolean }) {
  if (overdue) return <span className="inline-flex items-center rounded-md bg-red-50 px-2 py-0.5 text-xs font-medium whitespace-nowrap text-red-800 ring-1 ring-red-200 ring-inset dark:bg-red-500/15 dark:text-red-300 dark:ring-red-500/30">{status === "waiting_client" ? "Overdue · waiting on client" : "Overdue"}</span>;
  const s = STATUS_INFO[status];
  return <span className={cn("inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset", s.tone)}>{s.label}</span>;
}

const today = () => new Date().toISOString().slice(0, 10);
const NONE = "none";

/** Mark filed: the acknowledgement number is required. */
function FileForm({ portal, f }: { portal: StaffPortal; f: FilingDetail }) {
  const { file } = useFilingActions(portal, f.id);
  const form = useForm({ defaultValues: { acknowledgement_no: f.acknowledgement_no ?? "", filed_on: today(), amount_paid: "", notes: "" } });
  const submit = form.handleSubmit(async (v) => {
    try {
      await file.mutateAsync({ acknowledgement_no: v.acknowledgement_no.trim(), filed_on: v.filed_on, amount_paid: v.amount_paid ? Number(v.amount_paid) : null, notes: v.notes.trim() || null });
      toast.success(`${f.rule_name} marked filed`);
    } catch (err) {
      applyApiError(err, form.setError, ["acknowledgement_no", "filed_on", "amount_paid", "notes"]);
    }
  });
  const e = form.formState.errors;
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
      </div>
      <Button type="submit" disabled={file.isPending} className="w-fit">
        {file.isPending ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />} Mark filed
      </Button>
    </form>
  );
}

function Body({ portal, f }: { portal: StaffPortal; f: FilingDetail }) {
  const { update } = useFilingActions(portal, f.id);
  const [notes, setNotes] = useState(f.notes ?? "");
  const [newDue, setNewDue] = useState("");
  const [reason, setReason] = useState("");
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
          </>
        )}
      </dl>

      {open && (
        <div className="flex flex-wrap gap-2">
          {f.status !== "in_progress" && <Button size="sm" variant="outline" disabled={update.isPending} onClick={() => void change({ status: "in_progress" }, "Marked in progress")}>Start working</Button>}
          {f.status !== "waiting_client" && <Button size="sm" variant="outline" disabled={update.isPending} onClick={() => void change({ status: "waiting_client" }, "Marked waiting on the client")}>Waiting on client</Button>}
          {f.status === "waiting_client" && (
            <Button size="sm" variant="outline" asChild>
              <Link href={`/${portal}/documents`}><ExternalLink className="size-4" /> Request documents</Link>
            </Button>
          )}
          <Button size="sm" variant="ghost" className="text-muted-foreground" disabled={update.isPending} onClick={() => void change({ status: "not_applicable", notes: notes.trim() || null }, "Marked not applicable")}>Not applicable</Button>
        </div>
      )}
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
