"use client";

import { Briefcase, SquareKanban } from "lucide-react";
import Link from "next/link";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { PriorityBadge, type Priority } from "@/components/shared/priority";
import { StatusBadge } from "@/components/shared/status-badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { useMyPlate } from "../hooks/use-workspace";
import type { PlateRow } from "../types/workspace.types";

const FILTERS = [
  { key: "all", label: "All", match: () => true },
  { key: "accounting", label: "Accounting tasks", match: (r: PlateRow) => r.kind === "accounting" },
  { key: "workspace", label: "Workspace", match: (r: PlateRow) => r.kind === "workspace" },
  { key: "overdue", label: "Overdue", match: (r: PlateRow) => r.due_state === "overdue" },
  { key: "today", label: "Due today", match: (r: PlateRow) => r.due_state === "today" },
  { key: "upcoming", label: "Upcoming", match: (r: PlateRow) => r.due_state === "upcoming" },
] as const;
type FilterKey = (typeof FILTERS)[number]["key"];

/** Workspace items use a five-step scale; show them on the shared four-step one. */
const toPriority = (p: string): Priority => (p === "highest" ? "urgent" : p === "lowest" ? "low" : (p as Priority));

/** Workspace statuses are named per space ("To do", "In review"); the category gives the colour. */
const WS_TONE = { todo: "todo", in_progress: "in_progress", done: "approved" } as const;

function Due({ row }: { row: PlateRow }) {
  if (!row.due_date) return <span className="text-muted-foreground">No due date</span>;
  if (row.due_state === "overdue") return <span className="text-destructive font-medium">Overdue · {formatDate(row.due_date)}</span>;
  if (row.due_state === "today") return <span className="font-medium text-amber-600 dark:text-amber-400">Today</span>;
  return <span>{formatDate(row.due_date)}</span>;
}

/**
 * "Everything on my plate": the signed-in person's accounting tasks and Workspace items in one read-only list.
 * Nothing is copied or edited here; each row opens the original record (the task sheet, or the item in its space).
 */
export function MyPlate({ onOpenTask }: { onOpenTask: (id: number) => void }) {
  const { data, isLoading, error, refetch } = useMyPlate();
  const [filter, setFilter] = useState<FilterKey>("all");
  const [client, setClient] = useState<string>("all"); // "all" | "none" (internal work) | client id
  const all = data ?? [];
  // Clients that appear in my work, for the client filter (internal Workspace items have none).
  const clients = [...new Map(all.filter((r) => r.client_id !== null).map((r) => [r.client_id!, r.client_name ?? ""])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const hasInternal = all.some((r) => r.client_id === null);
  const rows = client === "all" ? all : all.filter((r) => (client === "none" ? r.client_id === null : String(r.client_id) === client));
  const count = (key: FilterKey) => rows.filter(FILTERS.find((f) => f.key === key)!.match).length;
  const shown = rows.filter(FILTERS.find((f) => f.key === filter)!.match);

  return (
    <section className="bg-card min-w-0 rounded-xl border shadow-xs">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4">
        <div>
          <h2 className="font-medium">Everything on my plate</h2>
          <p className="text-muted-foreground text-xs">Accounting tasks and Workspace items assigned to you. Open one to work on it.</p>
        </div>
        <Link href="/team/queue" className="text-primary text-xs font-medium hover:underline">Work queue</Link>
      </header>

      <div className="flex flex-wrap items-center gap-2 border-b px-5 py-3">
        <Select value={client} onValueChange={setClient}>
          <SelectTrigger size="sm" className="w-48 text-xs" aria-label="Filter by client">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All clients</SelectItem>
            {clients.map(([id, name]) => <SelectItem key={id} value={String(id)}>{name}</SelectItem>)}
            {hasInternal && <SelectItem value="none">Internal (no client)</SelectItem>}
          </SelectContent>
        </Select>
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter my work">
        {FILTERS.map((f) => {
          const n = count(f.key);
          return (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={cn(
                "rounded-full border px-3 py-1 text-xs transition-colors",
                filter === f.key ? "border-primary bg-primary text-primary-foreground font-medium" : "hover:bg-muted",
                f.key === "overdue" && n > 0 && filter !== f.key && "border-destructive/40 text-destructive",
              )}
            >
              {f.label} <span className="tabular-nums opacity-70">{isLoading ? "" : n}</span>
            </button>
          );
        })}
        </div>
      </div>

      {error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : isLoading ? (
        <div className="space-y-2 p-5"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>
      ) : !shown.length ? (
        <EmptyState title={rows.length ? "Nothing here" : "You're all caught up"} description={rows.length ? "No work matches this filter." : "Nothing is assigned to you right now."} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-muted-foreground text-left text-xs">
              <tr className="border-b">
                <th className="px-5 py-2 font-medium">Task / item</th>
                <th className="px-3 py-2 font-medium">Client / space</th>
                <th className="px-3 py-2 font-medium">Type</th>
                <th className="px-3 py-2 font-medium">Added</th>
                <th className="px-3 py-2 font-medium">Due</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-5 py-2 font-medium">Priority</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {shown.map((r) => {
                const title = (
                  <>
                    <span className="block truncate font-medium">{r.title}</span>
                    {r.item_key && <span className="text-muted-foreground font-mono text-[11px]">{r.item_key}</span>}
                    {r.role === "reviewer" && <span className="text-muted-foreground text-[11px]">Waiting for your review</span>}
                  </>
                );
                return (
                  <tr key={`${r.kind}-${r.id}`} className="hover:bg-muted/40">
                    <td className="max-w-80 px-5 py-2.5">
                      {r.kind === "accounting" ? (
                        <button type="button" onClick={() => onOpenTask(r.id)} className="w-full text-left hover:underline">{title}</button>
                      ) : (
                        <Link href={`/projects/${r.space_key}/board?item=${r.item_key}`} className="block hover:underline">{title}</Link>
                      )}
                    </td>
                    <td className="text-muted-foreground max-w-48 truncate px-3 py-2.5">{r.context}</td>
                    <td className="px-3 py-2.5">
                      <span className="text-muted-foreground inline-flex items-center gap-1.5 text-xs whitespace-nowrap">
                        {r.kind === "accounting" ? <Briefcase className="size-3.5" aria-hidden /> : <SquareKanban className="size-3.5" aria-hidden />}
                        {r.kind === "accounting" ? "Accounting" : "Workspace"}
                      </span>
                    </td>
                    <td className="text-muted-foreground px-3 py-2.5 text-xs whitespace-nowrap">{formatDate(r.added_at)}</td>
                    <td className="px-3 py-2.5 text-xs whitespace-nowrap"><Due row={r} /></td>
                    <td className="px-3 py-2.5">
                      {r.kind === "accounting" ? <StatusBadge status={r.status} /> : <StatusBadge status={WS_TONE[r.status_category ?? "todo"]} label={r.status} />}
                    </td>
                    <td className="px-5 py-2.5"><PriorityBadge priority={toPriority(r.priority)} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
