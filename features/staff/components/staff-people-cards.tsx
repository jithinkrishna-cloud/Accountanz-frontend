"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarOff, ExternalLink, GraduationCap, Plus, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { StatusBadge } from "@/components/shared/status-badge";
import { SubmitButton } from "@/components/shared/submit-button";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useAssignmentOptions } from "@/features/assignments/hooks/use-assignments";
import { ApiError } from "@/lib/api-client";
import { formatDate } from "@/lib/format";
import { staffService } from "../services/staff-service";
import type { Qualification, StaffLeave } from "../types/staff.types";

const qualKey = (id: number) => ["admin", "staff", "qualifications", id] as const;
const leaveKey = (id: number) => ["admin", "staff", "leave", id] as const;

/** Verified, active accountants other than `exclude`: who can cover or take over. */
export function AccountantPicker({
  id,
  value,
  onChange,
  exclude,
  placeholder = "Choose an accountant",
}: {
  id: string;
  value: number | null;
  onChange: (v: number) => void;
  exclude: number;
  placeholder?: string;
}) {
  const { data, isLoading } = useAssignmentOptions();
  const people = (data?.staff ?? []).filter((s) => s.user_id !== exclude && s.verification_status === "verified");
  return (
    <Select value={value ? String(value) : ""} onValueChange={(v) => onChange(Number(v))} disabled={isLoading}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue placeholder={isLoading ? "Loading…" : placeholder} />
      </SelectTrigger>
      <SelectContent>
        {people.length === 0 && <div className="text-muted-foreground px-2 py-1.5 text-sm">No other verified accountants</div>}
        {people.map((p) => (
          <SelectItem key={p.user_id} value={String(p.user_id)}>
            {p.full_name} · {p.active_clients} client{p.active_clients === 1 ? "" : "s"}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function qualificationLine(q: Qualification) {
  return [q.issued_by, q.membership_no && `No. ${q.membership_no}`, q.year_obtained].filter(Boolean).join(" · ");
}

/** Admin: an accountant's qualifications, with the certificate to check and Verify / Reject. */
export function QualificationsAdminCard({ userId }: { userId: number }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: qualKey(userId), queryFn: () => staffService.qualifications(userId) });
  const [rejecting, setRejecting] = useState<Qualification | null>(null);
  const verify = useMutation({
    mutationFn: (v: { id: number; decision: "verified" | "rejected"; note?: string | null }) => staffService.verifyQualification(v.id, v),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qualKey(userId) });
      void qc.invalidateQueries({ queryKey: ["admin", "staff"] });
    },
  });

  const decide = async (q: Qualification, decision: "verified" | "rejected", note?: string) => {
    try {
      await verify.mutateAsync({ id: q.id, decision, note: note ?? null });
      toast.success(decision === "verified" ? `${q.title} verified` : `${q.title} rejected`);
      setRejecting(null);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : "Couldn't save the decision");
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><GraduationCap className="size-4" aria-hidden /> Qualifications</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? <Skeleton className="h-16 w-full" /> : !data?.length ? (
          <p className="text-muted-foreground text-sm">None added yet. The accountant adds them from My Profile.</p>
        ) : (
          <ul className="divide-y">
            {data.map((q) => (
              <li key={q.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <div className="min-w-0 space-y-0.5">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium">{q.title} <StatusBadge status={q.status} /></p>
                  {qualificationLine(q) && <p className="text-muted-foreground text-sm">{qualificationLine(q)}</p>}
                  {q.status === "rejected" && q.review_note && <p className="text-destructive text-sm">Rejected: {q.review_note}</p>}
                  {q.has_certificate ? (
                    <a href={staffService.certificateUrl(q.id)} target="_blank" rel="noopener noreferrer" className="text-primary inline-flex items-center gap-1 text-sm hover:underline">
                      View certificate <ExternalLink className="size-3.5" aria-hidden />
                    </a>
                  ) : (
                    <p className="text-muted-foreground text-sm">No certificate uploaded</p>
                  )}
                </div>
                <div className="flex gap-2">
                  {q.status !== "verified" && (
                    <Button size="sm" disabled={verify.isPending} onClick={() => void decide(q, "verified")}>Verify</Button>
                  )}
                  {q.status !== "rejected" && (
                    <Button size="sm" variant="outline" disabled={verify.isPending} onClick={() => setRejecting(q)}>Reject</Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
      {rejecting && <RejectDialog q={rejecting} pending={verify.isPending} onClose={() => setRejecting(null)} onReject={(note) => void decide(rejecting, "rejected", note)} />}
    </Card>
  );
}

function RejectDialog({ q, pending, onClose, onReject }: { q: Qualification; pending: boolean; onClose: () => void; onReject: (note: string) => void }) {
  const [note, setNote] = useState("");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Reject {q.title}?</DialogTitle>
          <DialogDescription>The accountant sees your reason on their profile and can add a corrected one.</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="reject-note">Reason</Label>
          <Textarea id="reject-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="e.g. Certificate is unreadable; membership number doesn't match ICAI records" />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <SubmitButton variant="destructive" pending={pending} disabled={!note.trim()} onClick={() => onReject(note.trim())}>Reject</SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const LEAVE_STATE: Record<StaffLeave["state"], { status: string; label: string }> = {
  scheduled: { status: "pending", label: "Scheduled" },
  covering: { status: "verified", label: "Covered now" },
  ended: { status: "neutral", label: "Ended" },
  cancelled: { status: "neutral", label: "Cancelled" },
};

/** Admin: leave with a cover person. The cover gets the person's client roles for the dates; tasks keep their owner. */
export function LeaveCard({ userId, name, active }: { userId: number; name: string; active: boolean }) {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: leaveKey(userId), queryFn: () => staffService.leave(userId) });
  const [adding, setAdding] = useState(false);
  const cancel = useMutation({
    mutationFn: (leaveId: number) => staffService.cancelLeave(userId, leaveId),
    onSuccess: () => {
      toast.success("Leave cancelled; cover access ended");
      void qc.invalidateQueries({ queryKey: leaveKey(userId) });
      void qc.invalidateQueries({ queryKey: ["admin", "staff"] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : "Couldn't cancel the leave"),
  });

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="flex items-center gap-2"><CalendarOff className="size-4" aria-hidden /> Leave and cover</CardTitle>
        {active && <Button size="sm" variant="outline" onClick={() => setAdding(true)}><Plus className="size-4" /> Record leave</Button>}
      </CardHeader>
      <CardContent>
        <p className="text-muted-foreground mb-3 text-sm">
          While {name} is away, the cover person gets their client roles and can work on their open tasks. The tasks stay {name}&apos;s.
        </p>
        {isLoading ? <Skeleton className="h-12 w-full" /> : !data?.length ? (
          <p className="text-muted-foreground text-sm">No leave recorded.</p>
        ) : (
          <ul className="divide-y">
            {data.map((l) => (
              <li key={l.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div className="space-y-0.5">
                  <p className="flex flex-wrap items-center gap-2 font-medium">
                    {formatDate(l.start_date)} to {formatDate(l.end_date)}
                    <StatusBadge status={LEAVE_STATE[l.state].status} label={LEAVE_STATE[l.state].label} />
                  </p>
                  <p className="text-muted-foreground">Covered by {l.cover_name}{l.note ? ` · ${l.note}` : ""}</p>
                </div>
                {(l.state === "scheduled" || l.state === "covering") && (
                  <Button size="sm" variant="ghost" disabled={cancel.isPending} onClick={() => cancel.mutate(l.id)}>
                    <X className="size-4" /> Cancel
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
      {adding && <LeaveDialog userId={userId} name={name} onClose={() => setAdding(false)} />}
    </Card>
  );
}

function LeaveDialog({ userId, name, onClose }: { userId: number; name: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [cover, setCover] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const add = useMutation({ mutationFn: () => staffService.addLeave(userId, { start_date: start, end_date: end, cover_user_id: cover ?? 0, note: note.trim() || null }) });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const local: Record<string, string> = {};
    if (!start) local.start_date = "Choose the first day";
    if (!end) local.end_date = "Choose the last day";
    if (!cover) local.cover_user_id = "Choose who covers";
    setErrors(local);
    if (Object.keys(local).length) return;
    try {
      const leave = await add.mutateAsync();
      toast.success(leave.state === "covering" ? `${leave.cover_name} is covering for ${name} now` : `Leave recorded. ${leave.cover_name} covers from ${formatDate(leave.start_date)}.`);
      void qc.invalidateQueries({ queryKey: leaveKey(userId) });
      void qc.invalidateQueries({ queryKey: ["admin", "staff"] });
      onClose();
    } catch (err) {
      if (err instanceof ApiError && Object.keys(err.fieldErrors).length) {
        setErrors(Object.fromEntries(Object.entries(err.fieldErrors).map(([k, v]) => [k, v?.[0] ?? err.message])));
      } else toast.error(err instanceof ApiError ? err.message : "Couldn't record the leave");
    }
  };

  const err = (k: string) => errors[k] && <p className="text-destructive text-sm">{errors[k]}</p>;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={(e) => void submit(e)} className="space-y-4" noValidate>
          <DialogHeader>
            <DialogTitle>Record leave for {name}</DialogTitle>
            <DialogDescription>On the first day, the cover person gets {name}&apos;s client roles until the last day and can work on their open tasks.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="leave-start">First day</Label>
              <Input id="leave-start" type="date" value={start} onChange={(e) => setStart(e.target.value)} />
              {err("start_date")}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="leave-end">Last day</Label>
              <Input id="leave-end" type="date" value={end} min={start || undefined} onChange={(e) => setEnd(e.target.value)} />
              {err("end_date")}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="leave-cover">Covered by</Label>
            <AccountantPicker id="leave-cover" value={cover} onChange={setCover} exclude={userId} />
            {err("cover_user_id")}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="leave-note">Note (optional)</Label>
            <Input id="leave-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="e.g. Annual leave" />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <SubmitButton pending={add.isPending}>Record leave</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
