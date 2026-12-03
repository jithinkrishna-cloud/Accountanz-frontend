import { api, type Paged } from "@/lib/api-client";
import type { AuditFilters, AuditLog } from "../types/audit.types";

const clean = (f: AuditFilters) => Object.fromEntries(Object.entries(f).filter(([, v]) => v)) as Record<string, string>;

/** Most rows one export may hold (the server refuses more). */
export const AUDIT_EXPORT_LIMIT = 50_000;

export const auditService = {
  list: (params: AuditFilters & { page?: number }) => api<Paged<AuditLog>>("/admin/audit-logs", { query: { ...params } }),
  /** A link that downloads the filtered log as CSV (the browser sends the session cookie). */
  exportUrl: (f: AuditFilters) => {
    const qs = new URLSearchParams(clean(f)).toString();
    return `/api/admin/audit-logs/export${qs ? `?${qs}` : ""}`;
  },
};
