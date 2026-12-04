"use client";

import { ArrowDown, ArrowUp, Building2, LayoutGrid, List, Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { StatusBadge } from "@/components/shared/status-badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate, humanize, parseUtc } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useMyClients } from "../hooks/use-workspace";
import type { MyClient } from "../types/workspace.types";

/** Above this many clients the page starts as a compact, sortable list instead of cards. */
const LIST_FROM = 20;

/** Health: needs attention when something is late or waiting on this accountant; the reasons say what. */
function health(c: MyClient) {
  const n = (v: unknown) => Number(v ?? 0);
  const reasons = [
    n(c.overdue_tasks) > 0 && `${n(c.overdue_tasks)} overdue`,
    n(c.my_returned) > 0 && `${n(c.my_returned)} returned to you`,
    n(c.awaiting_reply) > 0 && `${n(c.awaiting_reply)} ${n(c.awaiting_reply) === 1 ? "message" : "messages"} to reply`,
  ].filter(Boolean) as string[];
  return { attention: reasons.length > 0, reasons };
}

const FILTERS = [
  { key: "all", label: "All", match: () => true },
  { key: "attention", label: "Needs attention", match: (c: MyClient) => health(c).attention },
  { key: "documents", label: "Pending documents", match: (c: MyClient) => Number(c.open_requests) > 0 },
  { key: "review", label: "Pending review", match: (c: MyClient) => Number(c.my_reviews) > 0 },
] as const;
type FilterKey = (typeof FILTERS)[number]["key"];

type SortKey = "name" | "mine" | "overdue" | "documents" | "activity";

/** "Today", "Yesterday", or the date (last activity is stored in UTC; shown in local time). */
function activityLabel(utc: string | null) {
  if (!utc) return "No activity yet";
  const d = parseUtc(utc);
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(new Date()) - day(d)) / 86_400_000);
  return diff === 0 ? "Today" : diff === 1 ? "Yesterday" : formatDate(utc.slice(0, 10));
}

/**
 * "3 mine · 8 team": tasks I have to act on (same count as the dashboard), then open tasks assigned to anyone else,
 * so personal workload isn't read as the client total.
 */
function TaskSplit({ c }: { c: MyClient }) {
  const mine = Number(c.my_open_tasks);
  const team = Number(c.team_open_tasks);
  return (
    <span className="tabular-nums">
      <span className="text-foreground font-semibold">{mine}</span> mine · {team} team
    </span>
  );
}

function HealthBadge({ c }: { c: MyClient }) {
  const h = health(c);
  return h.attention ? (
    <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200 ring-inset dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30" title={h.reasons.join(", ")}>
      Attention
    </span>
  ) : (
    <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 ring-1 ring-emerald-200 ring-inset dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30">On track</span>
  );
}

function Stat({ n, label, alert }: { n: number; label: string; alert?: boolean }) {
  return (
    <div>
      <p className={cn("text-lg font-semibold tabular-nums", alert && n > 0 && "text-destructive")}>{n}</p>
      <p className="text-muted-foreground text-xs">{label}</p>
    </div>
  );
}

function ClientCard({ c }: { c: MyClient }) {
  const h = health(c);
  return (
    <Link href={`/team/clients/${c.id}`} className="bg-card hover:border-primary/40 block h-full rounded-xl border p-5 shadow-xs transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="bg-primary/10 text-primary flex size-9 shrink-0 items-center justify-center rounded-lg"><Building2 className="size-4" aria-hidden /></span>
          <div className="min-w-0">
            <p className="truncate font-medium">{c.name}</p>
            <p className="text-muted-foreground truncate text-xs">{c.package_name ?? "No active package"}</p>
          </div>
        </div>
        <HealthBadge c={c} />
      </div>
      <p className="text-muted-foreground mt-3 text-xs">My role: {c.roles ? c.roles.split(",").map(humanize).join(", ") : "Admin access"}</p>
      {h.attention && <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">{h.reasons.join(" · ")}</p>}
      <p className="text-muted-foreground mt-4 border-t pt-4 text-xs">
        Open tasks: <span className="text-sm"><TaskSplit c={c} /></span>
      </p>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <Stat n={Number(c.overdue_tasks)} label="Overdue" alert />
        <Stat n={Number(c.open_requests)} label="Docs owed" />
        <Stat n={Number(c.my_reviews)} label="To review" />
      </div>
      <div className="text-muted-foreground mt-3 flex items-center justify-between gap-2 text-xs">
        <span>Last activity: {activityLabel(c.last_activity)}</span>
        <span className="inline-flex items-center gap-1">This month <StatusBadge status={c.closing_status} /></span>
      </div>
    </Link>
  );
}

function SortHeader({ k, label, sort, onSort, className }: { k: SortKey; label: string; sort: { key: SortKey; desc: boolean }; onSort: (k: SortKey) => void; className?: string }) {
  const active = sort.key === k;
  const Arrow = sort.desc ? ArrowDown : ArrowUp;
  return (
    <th className={cn("px-3 py-2 font-medium", className)} aria-sort={active ? (sort.desc ? "descending" : "ascending") : "none"}>
      <button type="button" onClick={() => onSort(k)} className={cn("inline-flex items-center gap-1 hover:underline", active && "text-foreground")}>
        {label} {active && <Arrow className="size-3" aria-hidden />}
      </button>
    </th>
  );
}

const SORTERS: Record<SortKey, (a: MyClient, b: MyClient) => number> = {
  name: (a, b) => a.name.localeCompare(b.name),
  mine: (a, b) => Number(a.my_open_tasks) - Number(b.my_open_tasks),
  overdue: (a, b) => Number(a.overdue_tasks) - Number(b.overdue_tasks),
  documents: (a, b) => Number(a.open_requests) - Number(b.open_requests),
  activity: (a, b) => (a.last_activity ?? "").localeCompare(b.last_activity ?? ""),
};

function ClientTable({ rows, sort, onSort }: { rows: MyClient[]; sort: { key: SortKey; desc: boolean }; onSort: (k: SortKey) => void }) {
  return (
    <div className="bg-card overflow-x-auto rounded-xl border shadow-xs">
      <table className="w-full text-sm">
        <thead className="text-muted-foreground text-left text-xs">
          <tr className="border-b">
            <SortHeader k="name" label="Client" sort={sort} onSort={onSort} className="pl-5" />
            <th className="px-3 py-2 font-medium">Health</th>
            <SortHeader k="mine" label="Open tasks" sort={sort} onSort={onSort} />
            <SortHeader k="overdue" label="Overdue" sort={sort} onSort={onSort} />
            <SortHeader k="documents" label="Docs owed" sort={sort} onSort={onSort} />
            <th className="px-3 py-2 font-medium">To review</th>
            <SortHeader k="activity" label="Last activity" sort={sort} onSort={onSort} className="pr-5" />
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((c) => {
            const h = health(c);
            return (
              <tr key={c.id} className="hover:bg-muted/40">
                <td className="max-w-72 py-2.5 pr-3 pl-5">
                  <Link href={`/team/clients/${c.id}`} className="block truncate font-medium hover:underline">{c.name}</Link>
                  <span className="text-muted-foreground block truncate text-xs">{c.roles ? c.roles.split(",").map(humanize).join(", ") : "Admin access"}</span>
                </td>
                <td className="px-3 py-2.5">
                  <HealthBadge c={c} />
                  {h.attention && <span className="text-muted-foreground mt-0.5 block text-[11px]">{h.reasons.join(" · ")}</span>}
                </td>
                <td className="text-muted-foreground px-3 py-2.5 text-xs whitespace-nowrap"><TaskSplit c={c} /></td>
                <td className={cn("px-3 py-2.5 tabular-nums", Number(c.overdue_tasks) > 0 && "text-destructive font-medium")}>{Number(c.overdue_tasks)}</td>
                <td className="px-3 py-2.5 tabular-nums">{Number(c.open_requests)}</td>
                <td className="px-3 py-2.5 tabular-nums">{Number(c.my_reviews)}</td>
                <td className="text-muted-foreground py-2.5 pr-5 pl-3 text-xs whitespace-nowrap">{activityLabel(c.last_activity)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function MyClients() {
  const { data, isLoading, error, refetch } = useMyClients();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterKey>("all");
  const [chosenView, setView] = useState<"cards" | "list" | null>(null);
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "name", desc: false });

  const all = data ?? [];
  const view = chosenView ?? (all.length > LIST_FROM ? "list" : "cards");
  const q = search.trim().toLowerCase();
  const searched = q ? all.filter((c) => c.name.toLowerCase().includes(q) || c.legal_name.toLowerCase().includes(q)) : all;
  const shown = searched.filter(FILTERS.find((f) => f.key === filter)!.match);
  const sorted = view === "list" ? [...shown].sort((a, b) => SORTERS[sort.key](a, b) * (sort.desc ? -1 : 1)) : shown;
  const onSort = (key: SortKey) => setSort((s) => (s.key === key ? { key, desc: !s.desc } : { key, desc: key !== "name" }));

  return (
    <>
      <PageHeader
        title="My Clients"
        description={data ? `${all.length} ${all.length === 1 ? "company" : "companies"} you're assigned to today. Open tasks show yours first, then the rest of the team's.` : "Companies you're assigned to today, with what's open on each."}
      />
      {error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-44 rounded-xl" />)}</div>
      ) : !all.length ? (
        <div className="bg-card rounded-xl border"><EmptyState title="No clients assigned" description="An admin assigns you to clients in Assignments. Access starts on the assignment's start date." /></div>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="relative w-full max-w-xs">
              <Search className="text-muted-foreground absolute top-1/2 left-2.5 size-4 -translate-y-1/2" aria-hidden />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search clients" className="pl-8" aria-label="Search clients" />
            </div>
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter clients">
              {FILTERS.map((f) => {
                const n = searched.filter(f.match).length;
                return (
                  <button
                    key={f.key}
                    type="button"
                    role="tab"
                    aria-selected={filter === f.key}
                    onClick={() => setFilter(f.key)}
                    className={cn("rounded-full border px-3 py-1 text-xs transition-colors", filter === f.key ? "border-primary bg-primary text-primary-foreground font-medium" : "hover:bg-muted")}
                  >
                    {f.label} <span className="tabular-nums opacity-70">{n}</span>
                  </button>
                );
              })}
            </div>
            <div className="ml-auto flex rounded-lg border p-0.5" role="group" aria-label="Layout">
              <button type="button" aria-pressed={view === "cards"} onClick={() => setView("cards")} className={cn("rounded-md p-1.5", view === "cards" ? "bg-muted text-foreground" : "text-muted-foreground")} aria-label="Cards"><LayoutGrid className="size-4" /></button>
              <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")} className={cn("rounded-md p-1.5", view === "list" ? "bg-muted text-foreground" : "text-muted-foreground")} aria-label="List"><List className="size-4" /></button>
            </div>
          </div>

          {!sorted.length ? (
            <div className="bg-card rounded-xl border"><EmptyState title="No clients match" description={q ? `Nothing matches "${search.trim()}" with this filter.` : "No client matches this filter."} /></div>
          ) : view === "list" ? (
            <ClientTable rows={sorted} sort={sort} onSort={onSort} />
          ) : (
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {sorted.map((c) => <li key={c.id}><ClientCard c={c} /></li>)}
            </ul>
          )}
        </>
      )}
    </>
  );
}
