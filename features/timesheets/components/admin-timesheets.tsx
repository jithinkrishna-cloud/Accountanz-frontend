"use client";

import { ChevronDown, ChevronRight } from "lucide-react";
import { Fragment, useState } from "react";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { humanize } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useEffortReport, useTimesheetPeople } from "../hooks/use-timesheet";
import { addDays, dayMonth, hm, mondayOf, todayIst } from "../time";
import type { EffortClient } from "../types/timesheet.types";
import { TimesheetView } from "./my-timesheet";

type RangeId = "this_week" | "last_week" | "this_month" | "last_month" | "custom";
const RANGES: { id: RangeId; label: string }[] = [
  { id: "this_week", label: "This week" },
  { id: "last_week", label: "Last week" },
  { id: "this_month", label: "This month" },
  { id: "last_month", label: "Last month" },
  { id: "custom", label: "Custom dates" },
];

function rangeOf(id: Exclude<RangeId, "custom">, today: string): { from: string; to: string } {
  const monday = mondayOf(today);
  const firstOfMonth = `${today.slice(0, 7)}-01`;
  switch (id) {
    case "this_week":
      return { from: monday, to: today };
    case "last_week":
      return { from: addDays(monday, -7), to: addDays(monday, -1) };
    case "this_month":
      return { from: firstOfMonth, to: today };
    case "last_month": {
      const end = addDays(firstOfMonth, -1);
      return { from: `${end.slice(0, 7)}-01`, to: end };
    }
  }
}

const clientLabel = (c: EffortClient) => c.client_name ?? "No client (internal)";

/** Effort per client: who worked on it, task time vs workspace time, and each client's share of the total. */
function EffortByClient() {
  const today = todayIst();
  const [range, setRange] = useState<RangeId>("this_month");
  const [custom, setCustom] = useState(() => rangeOf("this_month", today));
  const { from, to } = range === "custom" ? custom : rangeOf(range, today);
  const valid = from <= to;
  const { data, isLoading, error, refetch } = useEffortReport(from, valid ? to : from);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const toggle = (key: string) => setOpen((s) => {
    const n = new Set(s);
    if (n.has(key)) n.delete(key);
    else n.add(key);
    return n;
  });

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <Select value={range} onValueChange={(v) => setRange(v as RangeId)}>
          <SelectTrigger className="w-44" aria-label="Date range"><SelectValue /></SelectTrigger>
          <SelectContent>{RANGES.map((r) => <SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>)}</SelectContent>
        </Select>
        {range === "custom" ? (
          <div className="flex flex-wrap items-center gap-2">
            <Input type="date" aria-label="From" className="w-40" value={custom.from} max={today} onChange={(e) => e.target.value && setCustom((c) => ({ ...c, from: e.target.value }))} />
            <span className="text-muted-foreground text-sm">to</span>
            <Input type="date" aria-label="To" className="w-40" value={custom.to} max={today} onChange={(e) => e.target.value && setCustom((c) => ({ ...c, to: e.target.value }))} />
            {!valid && <span className="text-destructive text-sm">The end date must be on or after the start date.</span>}
          </div>
        ) : (
          <p className="text-muted-foreground pb-2 text-sm tabular-nums">{dayMonth(from)} – {dayMonth(to)} {to.slice(0, 4)}</p>
        )}
      </div>

      {error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : isLoading || !data ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : data.clients.length === 0 ? (
        <EmptyState title="No time logged in these dates" description="Time appears here as your team logs it on tasks and workspace items." />
      ) : (
        <div className="bg-card overflow-x-auto rounded-xl border shadow-xs">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead>
              <tr className="text-muted-foreground border-b text-left text-xs font-medium tracking-wide uppercase">
                <th scope="col" className="px-4 py-3">Client</th>
                <th scope="col" className="px-4 py-3 text-right">Tasks</th>
                <th scope="col" className="px-4 py-3 text-right">Workspace</th>
                <th scope="col" className="px-4 py-3 text-right">Total</th>
                <th scope="col" className="w-[26%] px-4 py-3">Share of time</th>
              </tr>
            </thead>
            <tbody>
              {data.clients.map((c) => {
                const key = String(c.client_id ?? "none");
                const expanded = open.has(key);
                const share = data.total ? Math.round((c.total / data.total) * 100) : 0;
                return (
                  <Fragment key={key}>
                    <tr className="border-b">
                      <th scope="row" className="px-2 py-2 text-left font-medium">
                        <button type="button" className="hover:bg-muted flex w-full items-center gap-2 rounded-md px-2 py-1 text-left" aria-expanded={expanded} onClick={() => toggle(key)}>
                          {expanded ? <ChevronDown className="size-4 shrink-0" aria-hidden /> : <ChevronRight className="size-4 shrink-0" aria-hidden />}
                          <span className={cn(!c.client_id && "text-muted-foreground")}>{clientLabel(c)}</span>
                          <span className="text-muted-foreground text-xs font-normal">{c.people.length} {c.people.length === 1 ? "person" : "people"}</span>
                        </button>
                      </th>
                      <td className="px-4 text-right tabular-nums">{hm(c.task_minutes) || "–"}</td>
                      <td className="px-4 text-right tabular-nums">{hm(c.workspace_minutes) || "–"}</td>
                      <td className="px-4 text-right font-semibold tabular-nums">{hm(c.total)}</td>
                      <td className="px-4">
                        <div className="flex items-center gap-2">
                          <div className="bg-muted h-2 flex-1 overflow-hidden rounded-full" aria-hidden>
                            <div className="bg-primary h-full rounded-full" style={{ width: `${share}%` }} />
                          </div>
                          <span className="text-muted-foreground w-9 text-right text-xs tabular-nums">{share}%</span>
                        </div>
                      </td>
                    </tr>
                    {expanded &&
                      c.people.map((p) => (
                        <tr key={`${key}-${p.user_id}`} className="bg-muted/30 border-b text-sm">
                          <td className="py-2 pr-4 pl-12">{p.full_name}</td>
                          <td className="px-4 text-right tabular-nums">{hm(p.task_minutes) || "–"}</td>
                          <td className="px-4 text-right tabular-nums">{hm(p.workspace_minutes) || "–"}</td>
                          <td className="px-4 text-right tabular-nums">{hm(p.total)}</td>
                          <td className="text-muted-foreground px-4 text-xs">{c.total ? Math.round((p.total / c.total) * 100) : 0}% of this client</td>
                        </tr>
                      ))}
                  </Fragment>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="bg-muted/50 font-semibold">
                <th scope="row" className="px-4 py-3 text-left">All clients</th>
                <td className="px-4 text-right tabular-nums">{hm(data.clients.reduce((n, c) => n + c.task_minutes, 0)) || "–"}</td>
                <td className="px-4 text-right tabular-nums">{hm(data.clients.reduce((n, c) => n + c.workspace_minutes, 0)) || "–"}</td>
                <td className="px-4 text-right tabular-nums">{hm(data.total)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      <p className="text-muted-foreground mt-3 text-xs">Internal effort only: nothing here is billed to clients.</p>
    </>
  );
}

/** Anyone's week, read-only: only the person themself logs and changes their time. */
function PeopleTimesheets() {
  const [anchor, setAnchor] = useState(todayIst);
  const people = useTimesheetPeople(mondayOf(anchor));
  const [userId, setUserId] = useState<number>();
  const list = people.data ?? [];
  const chosen = userId ?? list.find((p) => p.minutes > 0)?.id ?? list[0]?.id;

  const picker = (
    <Select value={chosen ? String(chosen) : ""} onValueChange={(v) => setUserId(Number(v))} disabled={!list.length}>
      <SelectTrigger className="w-64" aria-label="Person"><SelectValue placeholder={people.isLoading ? "Loading people…" : "Pick a person"} /></SelectTrigger>
      <SelectContent>
        {list.map((p) => (
          <SelectItem key={p.id} value={String(p.id)}>
            {p.full_name} <span className="text-muted-foreground">· {humanize(p.portal_role)} · {hm(p.minutes) || "0h"}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  if (people.error) return <ErrorState error={people.error} onRetry={() => void people.refetch()} />;
  return <TimesheetView portal="admin" userId={chosen} anchor={anchor} onAnchor={setAnchor} actions={picker} />;
}

const TABS = [
  { id: "effort", label: "Effort by client" },
  { id: "weekly", label: "Weekly timesheets" },
] as const;

/** Admin portal: time across the firm. */
export function AdminTimesheets() {
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("effort");
  return (
    <>
      <PageHeader title="Timesheets" description="Time your team logs on tasks and workspace items, per client and per person. For internal effort tracking only." />
      <div role="tablist" aria-label="Timesheet views" className="bg-muted mb-5 inline-flex rounded-lg p-1">
        {TABS.map((t) => (
          <Button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            variant="ghost"
            size="sm"
            className={cn("rounded-md", tab === t.id && "bg-background hover:bg-background shadow-sm")}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </Button>
        ))}
      </div>
      <div role="tabpanel">{tab === "effort" ? <EffortByClient /> : <PeopleTimesheets />}</div>
    </>
  );
}
