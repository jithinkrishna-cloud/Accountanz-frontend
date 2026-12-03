"use client";

import { ChevronLeft, ChevronRight, Lock, SquareKanban } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { addDays, dayMonth, hm, weekdayShort, weekLabel } from "../time";
import type { TimesheetRow, TimesheetWeek } from "../types/timesheet.types";

/** Previous / this week / next, with the dates of the week shown. */
export function WeekNav({ week, today, onChange }: { week: { week_start: string; week_end: string } | undefined; today: string; onChange: (anyDayOfWeek: string) => void }) {
  const start = week?.week_start;
  const isThisWeek = !!start && today >= start && today <= (week?.week_end ?? "");
  return (
    <div className="flex items-center gap-1">
      <Button variant="outline" size="icon" aria-label="Previous week" disabled={!start} onClick={() => start && onChange(addDays(start, -7))}>
        <ChevronLeft className="size-4" />
      </Button>
      <Button variant="outline" disabled={isThisWeek} onClick={() => onChange(today)}>This week</Button>
      <Button variant="outline" size="icon" aria-label="Next week" disabled={!start || isThisWeek} onClick={() => start && onChange(addDays(start, 7))}>
        <ChevronRight className="size-4" />
      </Button>
      <span className="ml-2 text-sm font-medium tabular-nums" aria-live="polite">{week ? weekLabel(week.week_start, week.week_end) : ""}</span>
    </div>
  );
}

/** "OPS-12" → its workspace page. */
const itemHref = (refKey: string) => {
  const i = refKey.lastIndexOf("-");
  return `/projects/${refKey.slice(0, i)}/items/${refKey.slice(i + 1)}`;
};

function RowLabel({ row, onOpenTask }: { row: TimesheetRow; onOpenTask?: (taskId: number) => void }) {
  return (
    <div className="min-w-0">
      <p className="text-muted-foreground truncate text-xs">{row.client_name ?? "No client (internal)"}</p>
      {row.source === "workspace" && row.ref_key ? (
        <Link href={itemHref(row.ref_key)} className="flex items-center gap-1.5 font-medium hover:underline">
          <SquareKanban className="text-muted-foreground size-3.5 shrink-0" aria-hidden />
          <span className="text-muted-foreground shrink-0 text-xs">{row.ref_key}</span>
          <span className="truncate">{row.title}</span>
        </Link>
      ) : onOpenTask ? (
        <button type="button" className="block max-w-full truncate text-left font-medium hover:underline" onClick={() => onOpenTask(row.ref_id)}>
          {row.title}
        </button>
      ) : (
        <p className="truncate font-medium">{row.title}</p>
      )}
    </div>
  );
}

/**
 * The week as a grid: one row per task or workspace item, a column per day, totals on the right and at the bottom.
 * Clicking a day cell opens that day's entries.
 */
export function WeekGrid({
  week,
  onCell,
  onOpenTask,
}: {
  week: TimesheetWeek;
  onCell: (row: TimesheetRow, day: string) => void;
  onOpenTask?: (taskId: number) => void;
}) {
  const { days, today } = week;
  const weekend = (i: number) => i >= 5;
  return (
    <div className="bg-card overflow-x-auto rounded-xl border shadow-xs">
      <table className="w-full min-w-[620px] sm:min-w-[860px] border-collapse text-sm">
        <thead>
          <tr className="border-b">
            <th scope="col" className="bg-card sticky left-0 z-10 w-36 px-3 py-3 sm:w-[32%] sm:px-4 text-left text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Task
            </th>
            {days.map((d, i) => (
              <th
                key={d}
                scope="col"
                className={cn("px-2 py-3 text-center text-xs font-medium whitespace-nowrap", d === today ? "text-primary" : "text-muted-foreground", weekend(i) && "bg-muted/40")}
                aria-current={d === today ? "date" : undefined}
              >
                <span className="block uppercase">{weekdayShort(d)}</span>
                <span className={cn("block tabular-nums", d === today && "font-semibold")}>{dayMonth(d)}</span>
              </th>
            ))}
            <th scope="col" className="px-4 py-3 text-right text-xs font-medium tracking-wide text-muted-foreground uppercase">Total</th>
          </tr>
        </thead>
        <tbody>
          {week.rows.map((row) => (
            <tr key={row.key} className="border-b last:border-b-0">
              <th scope="row" className="bg-card sticky left-0 z-10 max-w-36 px-3 py-2.5 text-left font-normal sm:max-w-none sm:px-4">
                <RowLabel row={row} onOpenTask={onOpenTask} />
              </th>
              {days.map((d, i) => {
                const mins = row.minutes[i] ?? 0;
                const locked = mins > 0 && row.entries.filter((e) => e.logged_on === d).every((e) => e.locked);
                const canAdd = week.editable && row.source === "task" && d <= today;
                const clickable = mins > 0 || canAdd;
                return (
                  <td key={d} className={cn("p-1 text-center", weekend(i) && "bg-muted/40", d === today && "bg-primary/5")}>
                    {clickable ? (
                      <button
                        type="button"
                        onClick={() => onCell(row, d)}
                        className={cn(
                          "group flex h-9 w-full items-center justify-center gap-1 rounded-md px-1 text-sm whitespace-nowrap tabular-nums transition-colors",
                          mins ? "hover:bg-muted font-medium" : "text-muted-foreground/50 hover:bg-muted hover:text-foreground",
                        )}
                        aria-label={mins ? `${hm(mins)} on ${row.title}, ${dayMonth(d)}` : `Add time on ${row.title}, ${dayMonth(d)}`}
                      >
                        {mins ? hm(mins) : <span className="opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100">+</span>}
                        {locked && row.source === "task" && <Lock className="text-muted-foreground size-3" aria-label="Locked" />}
                      </button>
                    ) : (
                      <span className="text-muted-foreground/40" aria-hidden>
                        –
                      </span>
                    )}
                  </td>
                );
              })}
              <td className="px-4 text-right font-semibold whitespace-nowrap tabular-nums">{hm(row.total)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="bg-muted/50 border-t">
            <th scope="row" className="bg-muted sticky left-0 z-10 px-4 py-3 text-left text-sm font-semibold">
              Day total
            </th>
            {week.day_totals.map((m, i) => (
              <td key={days[i]} className={cn("px-2 py-3 text-center font-semibold whitespace-nowrap tabular-nums", !m && "text-muted-foreground/50 font-normal")}>
                {m ? hm(m) : "–"}
              </td>
            ))}
            <td className="px-4 py-3 text-right font-semibold tabular-nums">{hm(week.total) || "0h"}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
