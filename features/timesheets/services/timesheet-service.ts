import { api } from "@/lib/api-client";
import type { EffortReport, LoggableTask, TimesheetPerson, TimesheetWeek } from "../types/timesheet.types";

export type TimesheetPortal = "admin" | "team";

export interface NewEntry {
  task_id: number;
  minutes: number;
  logged_on: string;
  note: string | null;
}

const weekPath = (portal: TimesheetPortal) => (portal === "admin" ? "/admin/timesheets/week" : "/team/timesheet/week");

export const timesheetService = {
  week: (portal: TimesheetPortal, week: string, userId?: number) => api<TimesheetWeek>(weekPath(portal), { query: { week, user_id: userId } }),
  people: (week: string) => api<{ items: TimesheetPerson[] }>("/admin/timesheets/people", { query: { week } }).then((r) => r.items),
  effort: (from: string, to: string) => api<EffortReport>("/admin/timesheets/effort", { query: { from, to } }),
  tasks: () => api<{ items: LoggableTask[] }>("/team/timesheet/tasks").then((r) => r.items),
  add: (v: NewEntry) => api<void>("/team/timesheet/entries", { method: "POST", body: v }),
  update: (id: number, v: Partial<Omit<NewEntry, "task_id">>) => api<void>(`/team/timesheet/entries/${id}`, { method: "PATCH", body: v }),
  remove: (id: number) => api<void>(`/team/timesheet/entries/${id}`, { method: "DELETE" }),
};
