"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api-client";
import type { StaffPortal } from "@/types/auth";

/** Compliance calendar: types, API calls and hooks shared by the staff pages, the client page and the portal. */

export type FilingStatus = "upcoming" | "in_progress" | "waiting_client" | "filed" | "not_applicable";
export type Authority = "gst" | "tds" | "payroll" | "income_tax" | "roc" | "state";
export type HandledBy = "team" | "client";
export type FilingView = "open" | "overdue" | "week" | "waiting" | "filed_month" | "all";

export interface Filing {
  id: number;
  client_id: number;
  client_name: string;
  rule_code: string;
  rule_name: string;
  rule_description: string | null;
  authority: Authority | null;
  authority_label: string | null;
  period_label: string;
  period_start: string;
  period_end: string;
  due_date: string;
  original_due_date: string;
  due_change_reason: string | null;
  status: FilingStatus;
  handled_by: HandledBy;
  assignee_id: number | null;
  assignee_name: string | null;
  filed_on: string | null;
  filed_by_name: string | null;
  acknowledgement_no: string | null;
  amount_paid: number | null;
  request_id: number | null;
  request_status: string | null;
  notes: string | null;
  overdue: boolean;
  days_left: number;
}

export interface FilingDetail extends Filing {
  history: { action: string; details: string | null; actor_email: string | null; created_at: string }[];
  team: { user_id: number; full_name: string; roles: string[] }[];
}

export interface FilingSummary { overdue: number; week: number; waiting: number; filed_month: number; open: number; unassigned: number }

export interface FilingParams {
  view?: FilingView;
  client_id?: number;
  authority?: Authority;
  mine?: boolean;
  handled_by?: HandledBy;
}

export interface ComplianceSettings {
  profile: {
    business_type: string | null; state: string | null; gstin_status: string | null; tan_status: string | null; professional_tax_status: string | null;
    annual_turnover: number | null; gst_filing_frequency: "monthly" | "qrmp"; tax_audit_applicable: boolean; agm_date: string | null;
    pf_status: string | null; esi_status: string | null;
  };
  rules: {
    code: string; name: string; authority: Authority; authority_label: string; description: string;
    auto_applies: boolean; reason: string; enabled: boolean; enabled_override: boolean | null;
    engaged: boolean; handled_by: HandledBy; handled_by_override: HandledBy | null; assignee_id: number | null; assignee_override: number | null;
  }[];
  team: { user_id: number; full_name: string; roles: string[] }[];
  can_edit: boolean;
}

export interface SettingsBody {
  profile: { gst_filing_frequency: "monthly" | "qrmp"; tax_audit_applicable: boolean; agm_date: string | null; pf_status: string | null; esi_status: string | null };
  rules: { code: string; enabled: boolean | null; handled_by: HandledBy | null; assignee_id: number | null }[];
}

export interface FileBody { acknowledgement_no: string; filed_on: string; amount_paid?: number | null; notes?: string | null }
export type FilingUpdate = Partial<{ status: Exclude<FilingStatus, "filed">; assignee_id: number | null; handled_by: HandledBy; notes: string | null; due_date: string; due_change_reason: string | null }>;

export const AUTHORITIES: { value: Authority; label: string }[] = [
  { value: "gst", label: "GST" }, { value: "tds", label: "TDS" }, { value: "payroll", label: "Payroll" },
  { value: "income_tax", label: "Income tax" }, { value: "roc", label: "ROC / MCA" }, { value: "state", label: "State" },
];

export const STATUS_INFO: Record<FilingStatus, { label: string; tone: string }> = {
  upcoming: { label: "Upcoming", tone: "bg-muted text-muted-foreground ring-border" },
  in_progress: { label: "In progress", tone: "bg-sky-50 text-sky-800 ring-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:ring-sky-500/30" },
  waiting_client: { label: "Waiting on client", tone: "bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30" },
  filed: { label: "Filed", tone: "bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30" },
  not_applicable: { label: "Not applicable", tone: "bg-muted text-muted-foreground ring-border" },
};

/** "Due in 3 days", "Due today", "10 days overdue". */
export function dueText(f: Pick<Filing, "days_left" | "status" | "overdue">) {
  if (f.status === "filed" || f.status === "not_applicable") return null;
  if (f.overdue) return `${-f.days_left} day${f.days_left === -1 ? "" : "s"} overdue`;
  if (f.days_left === 0) return "Due today";
  if (f.days_left === 1) return "Due tomorrow";
  return `Due in ${f.days_left} days`;
}

const base = (portal: StaffPortal) => `/${portal}/compliance`;
export const complianceService = {
  list: (portal: StaffPortal, p: FilingParams) =>
    api<{ items: Filing[]; summary: FilingSummary }>(base(portal), { query: { ...p, mine: p.mine ? "1" : undefined } }),
  get: (portal: StaffPortal, id: number) => api<FilingDetail>(`${base(portal)}/${id}`),
  update: (portal: StaffPortal, id: number, body: FilingUpdate) => api<FilingDetail>(`${base(portal)}/${id}`, { method: "PATCH", body }),
  file: (portal: StaffPortal, id: number, body: FileBody) => api<FilingDetail>(`${base(portal)}/${id}/file`, { method: "POST", body }),
  settings: (portal: StaffPortal, clientId: number) => api<ComplianceSettings>(`${base(portal)}/clients/${clientId}/settings`),
  saveSettings: (portal: StaffPortal, clientId: number, body: SettingsBody) => api<ComplianceSettings>(`${base(portal)}/clients/${clientId}/settings`, { method: "PUT", body }),
  portal: () => api<{ items: Filing[] }>("/app/compliance"),
  portalFile: (id: number, body: FileBody) => api<{ items: Filing[] }>(`/app/compliance/${id}/file`, { method: "POST", body }),
};

const key = (portal: StaffPortal | "app") => [portal, "compliance"] as const;

export const useFilings = (portal: StaffPortal, p: FilingParams) =>
  useQuery({ queryKey: [...key(portal), "list", p], queryFn: () => complianceService.list(portal, p), placeholderData: keepPreviousData });

export const useFiling = (portal: StaffPortal, id: number | null) =>
  useQuery({ queryKey: [...key(portal), "filing", id], queryFn: () => complianceService.get(portal, id!), enabled: id !== null });

export const useComplianceSettings = (portal: StaffPortal, clientId: number) =>
  useQuery({ queryKey: [...key(portal), "settings", clientId], queryFn: () => complianceService.settings(portal, clientId) });

export function useFilingActions(portal: StaffPortal, id: number) {
  const qc = useQueryClient();
  const onSuccess = (data: FilingDetail) => {
    qc.setQueryData([...key(portal), "filing", id], data);
    void qc.invalidateQueries({ queryKey: [...key(portal), "list"] });
  };
  return {
    update: useMutation({ mutationFn: (body: FilingUpdate) => complianceService.update(portal, id, body), onSuccess }),
    file: useMutation({ mutationFn: (body: FileBody) => complianceService.file(portal, id, body), onSuccess }),
  };
}

export function useSaveComplianceSettings(portal: StaffPortal, clientId: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: SettingsBody) => complianceService.saveSettings(portal, clientId, body),
    onSuccess: (data) => {
      qc.setQueryData([...key(portal), "settings", clientId], data);
      void qc.invalidateQueries({ queryKey: [...key(portal), "list"] });
    },
  });
}

export const usePortalCompliance = () => useQuery({ queryKey: [...key("app"), "list"], queryFn: complianceService.portal });

export function usePortalFile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: FileBody & { id: number }) => complianceService.portalFile(id, body),
    onSuccess: (data) => qc.setQueryData([...key("app"), "list"], data),
  });
}
