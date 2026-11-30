"use client";

import { AlertTriangle, CalendarClock, CheckCircle2, ChevronLeft, ChevronRight, Hourglass, UserRound } from "lucide-react";
import { useState } from "react";
import { FilterSelect } from "@/components/shared/filter-select";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { Skeleton } from "@/components/ui/skeleton";
import { useStaffClientOptions } from "@/features/workspace/hooks/use-workspace";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { StaffPortal } from "@/types/auth";
import { AUTHORITIES, dueText, useFilings, type Authority, type Filing, type FilingView, type HandledBy } from "./compliance";
import { FilingSheet, FilingStatusBadge } from "./filing-sheet";

const TILES: { view: FilingView; label: string; icon: typeof AlertTriangle; tone: string; key: "overdue" | "week" | "waiting" | "filed_month" }[] = [
  { view: "overdue", label: "Overdue", icon: AlertTriangle, tone: "bg-red-500/15 text-red-700 dark:text-red-300", key: "overdue" },
  { view: "week", label: "Due in 7 days", icon: CalendarClock, tone: "bg-amber-500/15 text-amber-700 dark:text-amber-300", key: "week" },
  { view: "waiting", label: "Waiting on client", icon: Hourglass, tone: "bg-sky-500/15 text-sky-700 dark:text-sky-300", key: "waiting" },
  { view: "filed_month", label: "Filed this month", icon: CheckCircle2, tone: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300", key: "filed_month" },
];

/** Filings per page (the server pages the list; groups are within the page shown). */
const PAGE_SIZE = 25;

/** Open filings grouped by when they're due. */
function groupOf(f: Filing) {
  if (f.status === "filed" || f.status === "not_applicable") return "Done";
  if (f.overdue) return "Overdue";
  if (f.days_left <= 7) return "Due this week";
  if (f.days_left <= 31) return "Due this month";
  return "Later";
}
const GROUP_ORDER = ["Overdue", "Due this week", "Due this month", "Later", "Done"];

function Row({ f, onOpen, showClient }: { f: Filing; onOpen: () => void; showClient: boolean }) {
  return (
    <li>
      <button type="button" onClick={onOpen} className="hover:bg-muted/40 grid w-full gap-1 px-5 py-3 text-left text-sm transition-colors sm:grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_140px_150px] sm:items-center sm:gap-4">
        <div className="min-w-0">
          <p className="truncate font-medium">{f.rule_name} <span className="text-muted-foreground font-normal">· {f.period_label}</span></p>
          {showClient && <p className="text-muted-foreground truncate text-xs">{f.client_name}</p>}
        </div>
        <div className="text-muted-foreground min-w-0 truncate text-xs">
          {f.handled_by === "client" ? <span className="italic">Client files this</span> : f.assignee_name ? <span className="inline-flex items-center gap-1"><UserRound className="size-3" aria-hidden />{f.assignee_name}</span> : <span className="text-amber-700 dark:text-amber-400">Needs an owner</span>}
        </div>
        <div className="text-xs">
          <span className="block">{formatDate(f.due_date)}</span>
          {dueText(f) && <span className={cn("block", f.overdue ? "text-red-700 dark:text-red-400" : "text-muted-foreground")}>{dueText(f)}</span>}
        </div>
        <div><FilingStatusBadge status={f.status} overdue={f.overdue} /></div>
      </button>
    </li>
  );
}

export function CompliancePage({ portal = "admin" }: { portal?: StaffPortal }) {
  const clients = useStaffClientOptions(portal);
  const [view, setView] = useState<FilingView>("open");
  const [clientId, setClientId] = useState<string>();
  const [authority, setAuthority] = useState<Authority>();
  const [handledBy, setHandledBy] = useState<HandledBy>();
  const [mine, setMine] = useState(portal === "team");
  const [openId, setOpenId] = useState<number | null>(null);
  const [page, setPage] = useState(1);
  // Any filter change starts again from the first page.
  const filter = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };
  const q = useFilings(portal, { view, client_id: clientId ? Number(clientId) : undefined, authority, handled_by: handledBy, mine, page, pageSize: PAGE_SIZE });
  const items = q.data?.items ?? [];
  const total = q.data?.total ?? 0;
  const groups = GROUP_ORDER.map((g) => ({ g, rows: items.filter((f) => groupOf(f) === g) })).filter((x) => x.rows.length);
  const s = q.data?.summary;

  return (
    <>
      <PageHeader
        title="Compliance"
        description={portal === "admin" ? "Every client's statutory filings: what's due, overdue or waiting on the client, and who owns it." : "Filings for your clients: what's due, and what you need to do."}
      />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {TILES.map((t) => {
          const active = view === t.view;
          return (
            <button
              key={t.view}
              type="button"
              aria-pressed={active}
              onClick={() => filter(setView)(active ? "open" : t.view)}
              className={cn("bg-card hover:bg-muted/40 flex items-center gap-3 rounded-xl border p-4 text-left shadow-xs transition-colors", active && "ring-primary ring-2")}
            >
              <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-full", t.tone)}><t.icon className="size-5" aria-hidden /></span>
              <span>
                <span className="block text-2xl leading-tight font-semibold tabular-nums">{s ? s[t.key] : "–"}</span>
                <span className="text-muted-foreground text-xs">{t.label}</span>
              </span>
            </button>
          );
        })}
      </div>

      <section className="bg-card rounded-xl border shadow-xs">
        <div className="flex flex-col flex-wrap gap-3 border-b p-4 sm:flex-row sm:items-center">
          <FilterSelect allLabel="All clients" value={clientId} onChange={filter(setClientId)} options={clients.data ?? []} />
          <FilterSelect allLabel="All filings" value={authority} onChange={(v) => filter(setAuthority)(v as Authority | undefined)} options={AUTHORITIES} />
          <FilterSelect allLabel="Team and client" value={handledBy} onChange={(v) => filter(setHandledBy)(v as HandledBy | undefined)} options={[{ value: "team", label: "Our team files" }, { value: "client", label: "Client files" }]} />
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={mine} onChange={(e) => filter(setMine)(e.target.checked)} className="accent-primary size-4" /> Only mine
          </label>
          <span className="text-muted-foreground text-sm sm:ml-auto">
            {view === "open" ? "Open filings" : TILES.find((t) => t.view === view)?.label} · {total}
            {s && s.unassigned > 0 && <span className="text-amber-700 dark:text-amber-400"> · {s.unassigned} need an owner</span>}
          </span>
        </div>

        {q.error ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : q.isLoading ? (
          <div className="space-y-2 p-5">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-full" />)}</div>
        ) : items.length === 0 ? (
          <EmptyState title={view === "overdue" ? "Nothing overdue" : "No filings here"} description={view === "open" ? "Filings appear once clients have registrations (GST, TAN, PF…). Set them on the client's page." : undefined} />
        ) : (
          <div>
            <div className="text-muted-foreground hidden grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)_140px_150px] gap-4 border-b px-5 py-2 text-xs font-medium tracking-wide uppercase sm:grid">
              <span>Filing</span><span>Owner</span><span>Due</span><span>Status</span>
            </div>
            {groups.map(({ g, rows }) => (
              <div key={g}>
                <h3 className={cn("bg-muted/40 border-b px-5 py-1.5 text-xs font-semibold", g === "Overdue" && "text-red-700 dark:text-red-400")}>{g} · {rows.length}</h3>
                <ul className="divide-y border-b last:border-b-0">{rows.map((f) => <Row key={f.id} f={f} onOpen={() => setOpenId(f.id)} showClient={!clientId} />)}</ul>
              </div>
            ))}
            {total > PAGE_SIZE && (
              <div className="flex items-center justify-between gap-3 border-t px-5 py-3 text-sm">
                <span className="text-muted-foreground">{(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total}</span>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" disabled={page <= 1 || q.isFetching} onClick={() => setPage(page - 1)}><ChevronLeft className="size-4" /> Previous</Button>
                  <Button variant="outline" size="sm" disabled={page * PAGE_SIZE >= total || q.isFetching} onClick={() => setPage(page + 1)}>Next <ChevronRight className="size-4" /></Button>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
      <FilingSheet portal={portal} id={openId} onClose={() => setOpenId(null)} />
    </>
  );
}
