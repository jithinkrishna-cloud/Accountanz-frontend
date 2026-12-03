"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { KpiCard } from "@/components/shared/kpi-card";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TaskDetailSheet } from "@/features/tasks/components/task-detail-sheet";
import { useTimesheetWeek } from "../hooks/use-timesheet";
import type { TimesheetPortal } from "../services/timesheet-service";
import { hm, todayIst } from "../time";
import type { TimesheetRow, TimesheetWeek } from "../types/timesheet.types";
import { DayDialog, LogTimeDialog, type LogPreset } from "./time-dialogs";
import { WeekGrid, WeekNav } from "./week-grid";

/** Week totals at a glance: hours, days with time (Mon–Fri) and clients worked for. */
export function WeekSummary({ week }: { week: TimesheetWeek | undefined }) {
  const weekdaysLogged = week ? week.day_totals.slice(0, 5).filter(Boolean).length : 0;
  const clients = week ? new Set(week.rows.map((r) => r.client_id ?? "internal")).size : 0;
  const taskMinutes = week ? week.rows.filter((r) => r.source === "task").reduce((n, r) => n + r.total, 0) : 0;
  return (
    <>
    {/* Phones: one line instead of three cards. */}
    <p className="text-muted-foreground mb-3 text-sm sm:hidden" aria-live="polite">
      {week ? <><span className="text-foreground font-semibold">{hm(week.total) || "0h"}</span> this week · {weekdaysLogged} of 5 weekdays · {clients} {clients === 1 ? "client" : "clients"}</> : "Loading…"}
    </p>
    <div className="mb-4 hidden gap-3 sm:grid sm:grid-cols-3">
      <KpiCard
        label="This week"
        loading={!week}
        value={hm(week?.total ?? 0) || "0h"}
        details={week && week.total > taskMinutes ? [{ label: "Tasks", value: hm(taskMinutes) || "0h" }, { label: "Workspace", value: hm(week.total - taskMinutes) }] : undefined}
      />
      <KpiCard label="Weekdays with time" loading={!week} value={`${weekdaysLogged} of 5`} />
      <KpiCard label="Clients worked for" loading={!week} value={clients} />
    </div>
    </>
  );
}

/** New time defaults to today when it is in the week shown, otherwise to that week's last day. */
const defaultDate = (week: TimesheetWeek | undefined, today: string) =>
  !week || (week.week_start <= week.today && week.today <= week.week_end) ? (week?.today ?? today) : week.week_end;

/** Shared by the team page (your own week, editable) and the admin page (anyone's week, read-only). */
export function TimesheetView({ portal, userId, anchor, onAnchor, actions }: { portal: TimesheetPortal; userId?: number; anchor: string; onAnchor: (d: string) => void; actions?: React.ReactNode }) {
  const today = todayIst();
  const { data: week, isLoading, error, refetch } = useTimesheetWeek(portal, anchor, userId, portal === "team" || !!userId);
  // Keep only the row key, so the dialog always shows the latest entries after a change.
  const [cellRef, setCellRef] = useState<{ key: string; day: string } | null>(null);
  const cellRow = cellRef ? week?.rows.find((r) => r.key === cellRef.key) : undefined;
  const cell = cellRef && cellRow ? { row: cellRow, day: cellRef.day } : null;
  const [logging, setLogging] = useState<LogPreset | null>(null);
  const [openTask, setOpenTask] = useState<number | null>(null);
  const editable = !!week?.editable;

  const onCell = (row: TimesheetRow, day: string) => {
    const has = row.entries.some((e) => e.logged_on === day);
    if (!has && editable && row.source === "task") setLogging({ taskId: row.ref_id, taskLabel: `${row.client_name} · ${row.title}`, date: day });
    else setCellRef({ key: row.key, day });
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <WeekNav week={week} today={week?.today ?? today} onChange={onAnchor} />
        <div className="flex gap-2">
          {actions}
          {editable && (
            <Button onClick={() => setLogging({ date: defaultDate(week, today) })}>
              <Plus className="size-4" /> Log time
            </Button>
          )}
        </div>
      </div>

      {error ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : (
        <>
          <WeekSummary week={week} />
          {isLoading || !week ? (
            <Skeleton className="h-64 rounded-xl" />
          ) : week.rows.length === 0 ? (
            <EmptyState
              title="No time this week"
              description={editable ? "Log time on your tasks as you work. It shows here by day, and adds up per client." : "Nothing was logged in this week."}
              action={editable ? <Button size="sm" onClick={() => setLogging({ date: defaultDate(week, today) })}><Plus className="size-4" /> Log time</Button> : undefined}
            />
          ) : (
            <WeekGrid week={week} onCell={onCell} onOpenTask={setOpenTask} />
          )}
          {week && week.rows.some((r) => r.source === "task" && r.entries.some((e) => e.locked)) && (
            <p className="text-muted-foreground mt-3 text-xs">Entries with a lock are in a month whose payout is already approved, so they can&apos;t be changed.</p>
          )}
        </>
      )}

      <DayDialog
        cell={cell}
        editable={editable}
        onClose={() => setCellRef(null)}
        onAddMore={(row, day) => {
          setCellRef(null);
          setLogging({ taskId: row.ref_id, taskLabel: `${row.client_name} · ${row.title}`, date: day });
        }}
      />
      <LogTimeDialog preset={logging} today={week?.today ?? today} onClose={() => setLogging(null)} />
      <TaskDetailSheet portal={portal} taskId={openTask} onClose={() => setOpenTask(null)} />
    </>
  );
}

/** Team portal: your own week. */
export function MyTimesheet() {
  const [anchor, setAnchor] = useState(todayIst);
  return (
    <>
      <PageHeader title="Timesheet" description="Your time by day and task. It's for internal effort tracking; task time also counts towards your monthly payout." />
      <TimesheetView portal="team" anchor={anchor} onAnchor={setAnchor} />
    </>
  );
}
