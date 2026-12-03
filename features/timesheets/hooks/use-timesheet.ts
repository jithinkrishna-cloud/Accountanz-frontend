"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { timesheetService, type NewEntry, type TimesheetPortal } from "../services/timesheet-service";

export const useTimesheetWeek = (portal: TimesheetPortal, week: string, userId?: number, enabled = true) =>
  useQuery({
    queryKey: [portal, "timesheet", "week", week, userId ?? null],
    queryFn: () => timesheetService.week(portal, week, userId),
    placeholderData: keepPreviousData,
    enabled,
  });

export const useTimesheetPeople = (week: string) =>
  useQuery({ queryKey: ["admin", "timesheet", "people", week], queryFn: () => timesheetService.people(week), placeholderData: keepPreviousData });

export const useEffortReport = (from: string, to: string) =>
  useQuery({ queryKey: ["admin", "timesheet", "effort", from, to], queryFn: () => timesheetService.effort(from, to), placeholderData: keepPreviousData });

export const useLoggableTasks = (enabled: boolean) =>
  useQuery({ queryKey: ["team", "timesheet", "tasks"], queryFn: timesheetService.tasks, enabled, staleTime: 60_000 });

/** Time changes the timesheet, the task's own time log and the progress pages. */
function useRefresh() {
  const qc = useQueryClient();
  return () => {
    for (const key of [["team", "timesheet"], ["team", "tasks"], ["team", "progress"]]) void qc.invalidateQueries({ queryKey: key });
  };
}

export function useAddTime() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (v: NewEntry) => timesheetService.add(v), onSuccess: refresh });
}

export function useUpdateTime() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: ({ id, ...v }: { id: number; minutes?: number; logged_on?: string; note?: string | null }) => timesheetService.update(id, v), onSuccess: refresh });
}

export function useDeleteTime() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (id: number) => timesheetService.remove(id), onSuccess: refresh });
}
