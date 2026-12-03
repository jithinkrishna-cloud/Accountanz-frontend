/** Mirrors backend timesheets/timesheet.service.ts. Minutes everywhere; days are YYYY-MM-DD, Monday first. */
export interface TimesheetEntry {
  id: number;
  logged_on: string;
  minutes: number;
  note: string | null;
  /** Workspace time, or a month whose payout is approved or paid. */
  locked: boolean;
}

export interface TimesheetRow {
  key: string;
  source: "task" | "workspace";
  ref_id: number;
  /** Workspace items: "OPS-12". */
  ref_key: string | null;
  title: string;
  client_id: number | null;
  client_name: string | null;
  minutes: number[];
  total: number;
  entries: TimesheetEntry[];
}

export interface TimesheetWeek {
  week_start: string;
  week_end: string;
  days: string[];
  today: string;
  person: { id: number; full_name: string; email: string } | null;
  /** Only the person themself, in the team portal, can add or change time. */
  editable: boolean;
  rows: TimesheetRow[];
  day_totals: number[];
  total: number;
}

export interface LoggableTask {
  id: number;
  title: string;
  client_id: number;
  client_name: string;
  period: string;
  status: string;
  due_date: string | null;
}

export interface TimesheetPerson {
  id: number;
  full_name: string;
  email: string;
  portal_role: string;
  minutes: number;
}

export interface EffortPerson {
  user_id: number;
  full_name: string;
  task_minutes: number;
  workspace_minutes: number;
  total: number;
}

export interface EffortClient {
  client_id: number | null;
  client_name: string | null;
  task_minutes: number;
  workspace_minutes: number;
  total: number;
  people: EffortPerson[];
}

export interface EffortReport {
  from: string;
  to: string;
  total: number;
  clients: EffortClient[];
}
