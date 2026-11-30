"use client";

import { ArrowRight, Loader2, Settings2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { applyApiError } from "@/lib/form-errors";
import { formatDate, humanize } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { StaffPortal } from "@/types/auth";
import { dueText, useComplianceSettings, useFilings, useSaveComplianceSettings, type ComplianceSettings, type HandledBy, type SettingsBody } from "./compliance";
import { FilingSheet, FilingStatusBadge } from "./filing-sheet";

const REG = [{ value: "registered", label: "Registered" }, { value: "applied", label: "Applied" }, { value: "not_registered", label: "Not registered" }];
const AUTO = "auto";

/** Edit which filings apply to the client, who files each, and the fields that decide them. */
function SettingsSheet({ portal, clientId, s, open, onOpenChange }: { portal: StaffPortal; clientId: number; s: ComplianceSettings; open: boolean; onOpenChange: (o: boolean) => void }) {
  const save = useSaveComplianceSettings(portal, clientId);
  const [profile, setProfile] = useState<SettingsBody["profile"]>({
    gst_filing_frequency: s.profile.gst_filing_frequency, tax_audit_applicable: s.profile.tax_audit_applicable, agm_date: s.profile.agm_date,
    pf_status: s.profile.pf_status, esi_status: s.profile.esi_status,
  });
  const [rules, setRules] = useState(() => Object.fromEntries(s.rules.map((r) => [r.code, { enabled: r.enabled_override, handled_by: r.handled_by_override }])));
  const setRule = (code: string, patch: Partial<{ enabled: boolean | null; handled_by: HandledBy | null }>) => setRules((x) => ({ ...x, [code]: { ...x[code]!, ...patch } }));

  const submit = async () => {
    try {
      await save.mutateAsync({ profile, rules: s.rules.map((r) => ({ code: r.code, enabled: rules[r.code]!.enabled, handled_by: rules[r.code]!.handled_by, assignee_id: r.assignee_override })) });
      toast.success("Compliance settings saved; filings updated");
      onOpenChange(false);
    } catch (err) {
      applyApiError(err);
    }
  };
  const groups = [...new Set(s.rules.map((r) => r.authority_label))];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-full gap-0 overflow-y-auto p-0 sm:max-w-2xl">
        <SheetHeader className="border-b px-6 py-5">
          <SheetTitle>Compliance settings</SheetTitle>
          <SheetDescription>Filings switch on automatically from the client&apos;s registrations. Override any of them here; past filings are never removed.</SheetDescription>
        </SheetHeader>
        <div className="grid gap-6 px-6 py-5">
          <section className="grid gap-4 sm:grid-cols-2">
            <FormField id="gst-freq" label="GST returns">
              <Select value={profile.gst_filing_frequency} onValueChange={(v) => setProfile({ ...profile, gst_filing_frequency: v as "monthly" | "qrmp" })}>
                <SelectTrigger id="gst-freq" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="monthly">Monthly</SelectItem><SelectItem value="qrmp">Quarterly (QRMP)</SelectItem></SelectContent>
              </Select>
            </FormField>
            <FormField id="agm" label="Last AGM date" hint="Sets AOC-4 and MGT-7 due dates">
              <Input id="agm" type="date" value={profile.agm_date ?? ""} onChange={(e) => setProfile({ ...profile, agm_date: e.target.value || null })} />
            </FormField>
            {(["pf_status", "esi_status"] as const).map((k) => (
              <FormField key={k} id={k} label={k === "pf_status" ? "PF" : "ESI"}>
                <Select value={profile[k] ?? AUTO} onValueChange={(v) => setProfile({ ...profile, [k]: v === AUTO ? null : v })}>
                  <SelectTrigger id={k} className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value={AUTO}>Not recorded</SelectItem>{REG.map((r) => <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>)}</SelectContent>
                </Select>
              </FormField>
            ))}
            <label className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-sm sm:col-span-2">
              <span>Tax audit applicable <span className="text-muted-foreground block text-xs">Tax audit report due 30 Sep; ITR moves to 31 Oct</span></span>
              <Switch checked={profile.tax_audit_applicable} onCheckedChange={(c) => setProfile({ ...profile, tax_audit_applicable: c })} />
            </label>
            <p className="text-muted-foreground text-xs sm:col-span-2">GSTIN, TAN and professional tax come from the client&apos;s Tax &amp; registrations.</p>
          </section>

          {groups.map((g) => (
            <section key={g}>
              <h3 className="text-muted-foreground mb-2 text-xs font-semibold tracking-wide uppercase">{g}</h3>
              <ul className="divide-y rounded-lg border">
                {s.rules.filter((r) => r.authority_label === g).map((r) => {
                  const st = rules[r.code]!;
                  const enabled = st.enabled ?? r.auto_applies;
                  return (
                    <li key={r.code} className="flex flex-wrap items-center gap-3 px-3 py-2.5 text-sm">
                      <Switch checked={enabled} onCheckedChange={(c) => setRule(r.code, { enabled: c === r.auto_applies ? null : c })} aria-label={`${r.name} applies`} />
                      <div className="min-w-0 flex-1">
                        <p className={cn("font-medium", !enabled && "text-muted-foreground")}>{r.name}</p>
                        <p className="text-muted-foreground text-xs">{st.enabled == null ? r.reason : `Set manually (auto: ${r.reason.toLowerCase()})`}</p>
                      </div>
                      {enabled && (
                        <Select value={st.handled_by ?? AUTO} onValueChange={(v) => setRule(r.code, { handled_by: v === AUTO ? null : (v as HandledBy) })}>
                          <SelectTrigger size="sm" className="w-44"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value={AUTO}>{r.engaged ? "Our team (package)" : "Client (not in package)"}</SelectItem>
                            <SelectItem value="team">Our team</SelectItem>
                            <SelectItem value="client">The client</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
        <SheetFooter className="mt-auto flex-row justify-end gap-2 border-t px-6 py-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={save.isPending} onClick={() => void submit()}>{save.isPending && <Loader2 className="size-4 animate-spin" />} Save</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}

/** "Compliance" section on the client page: next filings, what applies, and the settings. */
export function ClientComplianceSection({ portal = "admin", clientId }: { portal?: StaffPortal; clientId: number }) {
  const settings = useComplianceSettings(portal, clientId);
  const filings = useFilings(portal, { client_id: clientId, view: "open" });
  const [editing, setEditing] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);
  const s = settings.data;
  const next = (filings.data?.items ?? []).slice(0, 6);
  const sum = filings.data?.summary;
  const on = s?.rules.filter((r) => r.enabled) ?? [];

  return (
    <section className="bg-card rounded-xl border shadow-xs">
      <div className="flex items-center justify-between gap-3 border-b px-5 py-4">
        <h2 className="font-medium">Compliance</h2>
        <div className="flex items-center gap-2">
          {s?.can_edit && <Button variant="outline" size="sm" onClick={() => setEditing(true)}><Settings2 className="size-4" /> Settings</Button>}
          <Link href={`/${portal}/compliance`} className="text-primary inline-flex items-center gap-0.5 text-xs font-medium hover:underline">All filings <ArrowRight className="size-3" /></Link>
        </div>
      </div>
      {!s || !filings.data ? (
        <div className="space-y-2 p-5"><Skeleton className="h-8 w-full" /><Skeleton className="h-24 w-full" /></div>
      ) : (
        <div className="grid gap-4 p-5">
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <span className={cn(sum!.overdue ? "font-medium text-red-700 dark:text-red-400" : "text-muted-foreground")}>{sum!.overdue} overdue</span>
            <span className="text-muted-foreground">{sum!.week} due this week</span>
            <span className="text-muted-foreground">{sum!.open} open</span>
            <span className="text-muted-foreground">{on.length} filing types tracked · {on.filter((r) => r.handled_by === "team").length} by our team</span>
          </div>
          {next.length === 0 ? (
            <p className="text-muted-foreground text-sm">No open filings. They appear once the client has registrations (GST, TAN, PF…).</p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {next.map((f) => (
                <li key={f.id}>
                  <button type="button" onClick={() => setOpenId(f.id)} className="hover:bg-muted/40 flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{f.rule_name} · {f.period_label}</span>
                      <span className="text-muted-foreground block text-xs">{f.handled_by === "client" ? "Client files" : (f.assignee_name ?? "Needs an owner")} · due {formatDate(f.due_date)}{dueText(f) ? ` · ${dueText(f)}` : ""}</span>
                    </span>
                    <FilingStatusBadge status={f.status} overdue={f.overdue} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="text-muted-foreground text-xs">
            {s.profile.gst_filing_frequency === "qrmp" ? "Quarterly GST (QRMP)" : "Monthly GST"} · {s.profile.business_type ? humanize(s.profile.business_type) : "Business type not set"} · {s.profile.state ?? "State not set"}
            {s.profile.agm_date ? ` · AGM ${formatDate(s.profile.agm_date)}` : ""}
          </p>
        </div>
      )}
      {s && editing && <SettingsSheet portal={portal} clientId={clientId} s={s} open={editing} onOpenChange={setEditing} />}
      <FilingSheet portal={portal} id={openId} onClose={() => setOpenId(null)} />
    </section>
  );
}
