"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Download, X } from "lucide-react";
import { useState } from "react";
import { DataTable, type Column } from "@/components/shared/data-table";
import { PageHeader } from "@/components/shared/page-header";
import { SearchInput } from "@/components/shared/search-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatIstDateTime, humanize } from "@/lib/format";
import { AUDIT_EXPORT_LIMIT, auditService } from "../services/audit-service";
import type { AuditLog } from "../types/audit.types";

const todayIst = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

const columns: Column<AuditLog>[] = [
  { key: "when", header: "When (IST)", cell: (r) => <span className="whitespace-nowrap tabular-nums">{formatIstDateTime(r.created_at)}</span> },
  { key: "action", header: "Action", cell: (r) => <span className="font-medium">{r.action}</span> },
  {
    key: "actor",
    header: "Person",
    cell: (r) => (
      <div className="min-w-0">
        {/* No role = done by the system; a role but no person = someone since removed. */}
        <p>{r.actor_name || r.actor_email || (r.actor_role ? "Former user" : "System")}</p>
        {(r.actor_role || (r.actor_name && r.actor_email)) && (
          <p className="text-muted-foreground text-xs">
            {[r.actor_name ? r.actor_email : null, r.actor_role ? humanize(r.actor_role) : null].filter(Boolean).join(" · ")}
          </p>
        )}
      </div>
    ),
  },
  { key: "entity", header: "Record", hideOnMobile: true, cell: (r) => <span className="text-muted-foreground">{r.entity_type}{r.client_name ? ` · ${r.client_name}` : ""}</span> },
  { key: "details", header: "Details", hideOnMobile: true, cell: (r) => <span className="text-muted-foreground">{r.details ?? "—"}</span> },
];

export function AuditLogList() {
  const [q, setQ] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const today = todayIst();
  const badRange = !!from && !!to && from > to;
  // A backwards range isn't sent: the list keeps the last valid result while the error shows.
  const filters = { q, from: badRange ? undefined : from || undefined, to: badRange ? undefined : to || undefined };
  const query = useQuery({ queryKey: ["admin", "audit", filters, page], queryFn: () => auditService.list({ ...filters, page }), placeholderData: keepPreviousData, enabled: !badRange });
  const total = query.data?.total ?? 0;
  const tooMany = total > AUDIT_EXPORT_LIMIT;
  const filtered = !!(q || from || to);
  const canExport = !badRange && !tooMany && total > 0;
  const setDate = (set: (v: string) => void) => (v: string) => { set(v); setPage(1); };

  return (
    <>
      <PageHeader
        title="Audit Logs"
        description="Who did what and when, across the practice. Times are Indian Standard Time."
        actions={
          canExport ? (
            <Button asChild variant="outline">
              <a href={auditService.exportUrl(filters)} download>
                <Download className="size-4" /> Export CSV
              </a>
            </Button>
          ) : (
            <Button variant="outline" disabled title={tooMany ? "Too many entries: narrow the date range" : "Nothing to export"}>
              <Download className="size-4" /> Export CSV
            </Button>
          )
        }
      />
      <div className="bg-card rounded-xl border shadow-xs">
        <div className="flex flex-col gap-3 border-b p-4 lg:flex-row lg:items-end">
          <SearchInput value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search action, person or detail" />
          <fieldset className="flex flex-wrap items-end gap-3">
            <legend className="sr-only">Date range (IST)</legend>
            <div className="grid gap-1">
              <Label htmlFor="audit-from" className="text-muted-foreground text-xs">From</Label>
              <Input id="audit-from" type="date" className="w-40" max={to || today} value={from} onChange={(e) => setDate(setFrom)(e.target.value)} aria-invalid={badRange} />
            </div>
            <div className="grid gap-1">
              <Label htmlFor="audit-to" className="text-muted-foreground text-xs">To</Label>
              <Input
                id="audit-to"
                type="date"
                className="w-40"
                min={from || undefined}
                max={today}
                value={to}
                onChange={(e) => setDate(setTo)(e.target.value)}
                aria-invalid={badRange}
                aria-describedby={badRange ? "audit-range-error" : undefined}
              />
            </div>
            {(from || to) && (
              <Button variant="ghost" size="sm" className="mb-0.5" onClick={() => { setFrom(""); setTo(""); setPage(1); }}>
                <X className="size-4" /> Clear dates
              </Button>
            )}
          </fieldset>
        </div>
        {(badRange || tooMany || (query.data && filtered)) && (
          <div className="border-b px-4 py-2.5 text-sm" aria-live="polite">
            {badRange ? (
              <p id="audit-range-error" className="text-destructive">The start date must be on or before the end date.</p>
            ) : tooMany ? (
              <p className="text-amber-700 dark:text-amber-400">
                {total.toLocaleString("en-IN")} entries match. Export is limited to {AUDIT_EXPORT_LIMIT.toLocaleString("en-IN")}: narrow the date range to export.
              </p>
            ) : (
              <p className="text-muted-foreground">{total.toLocaleString("en-IN")} {total === 1 ? "entry matches" : "entries match"}. Export CSV downloads all of them.</p>
            )}
          </div>
        )}
        <DataTable
          columns={columns}
          rows={query.data?.items}
          rowKey={(r) => r.id}
          isLoading={query.isLoading}
          error={query.error}
          onRetry={() => void query.refetch()}
          empty={{ title: filtered ? "No matching activity" : "No activity yet", description: filtered ? "Try a wider date range or a different search." : undefined }}
          pagination={query.data && { ...query.data, onPageChange: setPage }}
        />
      </div>
    </>
  );
}
