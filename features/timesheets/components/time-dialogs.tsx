"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Lock, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { FormField } from "@/components/shared/form-field";
import { SubmitButton } from "@/components/shared/submit-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { applyApiError } from "@/lib/form-errors";
import { useAddTime, useDeleteTime, useLoggableTasks, useUpdateTime } from "../hooks/use-timesheet";
import { hm, longDay, parseTime, TIME_HINT } from "../time";
import type { TimesheetEntry, TimesheetRow } from "../types/timesheet.types";

const minutesField = z
  .string()
  .trim()
  .min(1, "Enter the time")
  .refine((v) => parseTime(v) !== null, `Enter a time, ${TIME_HINT}`)
  .refine((v) => (parseTime(v) ?? 0) <= 720, "At most 12 hours per entry");

const logSchema = z.object({
  task_id: z.string().min(1, "Pick a task"),
  logged_on: z.iso.date("Pick the date"),
  minutes: minutesField,
  note: z.string().trim().max(500, "Keep the note under 500 characters"),
});
type LogValues = z.infer<typeof logSchema>;

export interface LogPreset {
  taskId?: number;
  /** Shown when the task isn't in the picker any more (e.g. approved a while ago). */
  taskLabel?: string;
  date: string;
}

/** Add time to one of your tasks. Opened from "Log time" or from an empty day on a task's row. */
export function LogTimeDialog({ preset, today, onClose }: { preset: LogPreset | null; today: string; onClose: () => void }) {
  const tasks = useLoggableTasks(!!preset);
  const add = useAddTime();
  const { register, control, handleSubmit, reset, setError, formState: { errors } } = useForm<LogValues>({
    resolver: zodResolver(logSchema),
    values: { task_id: preset?.taskId ? String(preset.taskId) : "", logged_on: preset?.date ?? today, minutes: "", note: "" },
  });
  const close = () => {
    reset();
    onClose();
  };
  const onSubmit = handleSubmit(async (v) => {
    try {
      await add.mutateAsync({ task_id: Number(v.task_id), logged_on: v.logged_on, minutes: parseTime(v.minutes)!, note: v.note || null });
      toast.success(`${hm(parseTime(v.minutes)!)} logged`);
      close();
    } catch (err) {
      applyApiError(err, setError, ["task_id", "logged_on", "minutes", "note"]);
    }
  });
  const options = tasks.data ?? [];
  const presetMissing = preset?.taskId && !options.some((t) => t.id === preset.taskId);

  return (
    <Dialog open={!!preset} onOpenChange={(o) => !o && close()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Log time</DialogTitle>
          <DialogDescription>Time on your tasks, for internal effort tracking. Task time also counts towards your monthly payout.</DialogDescription>
        </DialogHeader>
        <form id="log-time" onSubmit={onSubmit} className="grid gap-4" noValidate>
          <FormField id="lt-task" label="Task" error={errors.task_id?.message} hint={tasks.isLoading ? "Loading your tasks…" : "Tasks you're the assignee or reviewer on."}>
            <Controller
              control={control}
              name="task_id"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="lt-task" className="w-full" aria-invalid={!!errors.task_id}>
                    <SelectValue placeholder="Pick a task" />
                  </SelectTrigger>
                  <SelectContent>
                    {presetMissing && <SelectItem value={String(preset!.taskId)}>{preset!.taskLabel ?? "This task"}</SelectItem>}
                    {options.map((t) => (
                      <SelectItem key={t.id} value={String(t.id)}>
                        <span className="text-muted-foreground">{t.client_name} ·</span> {t.title}
                      </SelectItem>
                    ))}
                    {!tasks.isLoading && options.length === 0 && !presetMissing && (
                      <p className="text-muted-foreground px-2 py-3 text-sm">You have no tasks to log time on.</p>
                    )}
                  </SelectContent>
                </Select>
              )}
            />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="lt-date" label="Date" error={errors.logged_on?.message}>
              <Input id="lt-date" type="date" max={today} aria-invalid={!!errors.logged_on} {...register("logged_on")} />
            </FormField>
            <FormField id="lt-minutes" label="Time" hint={TIME_HINT} error={errors.minutes?.message}>
              <Input id="lt-minutes" inputMode="decimal" autoComplete="off" placeholder="1h 30m" aria-invalid={!!errors.minutes} {...register("minutes")} />
            </FormField>
          </div>
          <FormField id="lt-note" label="Note" hint="Optional: what you worked on." error={errors.note?.message}>
            <Textarea id="lt-note" rows={2} maxLength={500} {...register("note")} />
          </FormField>
        </form>
        <DialogFooter>
          <Button variant="outline" onClick={close}>Cancel</Button>
          <SubmitButton form="log-time" pending={add.isPending}>Log time</SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const editSchema = z.object({ minutes: minutesField, note: z.string().trim().max(500, "Keep the note under 500 characters") });
type EditValues = z.infer<typeof editSchema>;

function EntryEditor({ entry, onDone }: { entry: TimesheetEntry; onDone: () => void }) {
  const update = useUpdateTime();
  const { register, handleSubmit, setError, formState: { errors } } = useForm<EditValues>({
    resolver: zodResolver(editSchema),
    defaultValues: { minutes: hm(entry.minutes), note: entry.note ?? "" },
  });
  const onSubmit = handleSubmit(async (v) => {
    try {
      await update.mutateAsync({ id: entry.id, minutes: parseTime(v.minutes)!, note: v.note || null });
      toast.success("Time updated");
      onDone();
    } catch (err) {
      applyApiError(err, setError, ["minutes", "note"]);
    }
  });
  return (
    <form onSubmit={onSubmit} className="grid gap-3" noValidate>
      <FormField id={`e-${entry.id}-m`} label="Time" hint={TIME_HINT} error={errors.minutes?.message}>
        <Input id={`e-${entry.id}-m`} inputMode="decimal" autoComplete="off" aria-invalid={!!errors.minutes} {...register("minutes")} />
      </FormField>
      <FormField id={`e-${entry.id}-n`} label="Note" error={errors.note?.message}>
        <Textarea id={`e-${entry.id}-n`} rows={2} maxLength={500} {...register("note")} />
      </FormField>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onDone}>Cancel</Button>
        <SubmitButton size="sm" pending={update.isPending}>Save</SubmitButton>
      </div>
    </form>
  );
}

/** One task (or workspace item) on one day: its entries, changing or deleting your own, and adding more. */
export function DayDialog({
  cell,
  editable,
  onClose,
  onAddMore,
}: {
  cell: { row: TimesheetRow; day: string } | null;
  editable: boolean;
  onClose: () => void;
  onAddMore: (row: TimesheetRow, day: string) => void;
}) {
  const [editing, setEditing] = useState<number | null>(null);
  const [confirming, setConfirming] = useState<number | null>(null);
  const del = useDeleteTime();
  const entries = cell ? cell.row.entries.filter((e) => e.logged_on === cell.day) : [];
  const total = entries.reduce((n, e) => n + e.minutes, 0);
  const isTask = cell?.row.source === "task";
  const close = () => {
    setEditing(null);
    setConfirming(null);
    onClose();
  };
  const remove = async (id: number) => {
    try {
      await del.mutateAsync(id);
      toast.success("Time entry deleted");
      setConfirming(null);
      if (entries.length === 1) close(); // that was the last one on this day
    } catch (err) {
      applyApiError(err);
    }
  };

  return (
    <Dialog open={!!cell} onOpenChange={(o) => !o && close()}>
      <DialogContent className="sm:max-w-lg">
        {cell && (
          <>
            <DialogHeader>
              <DialogTitle className="pr-6">{cell.row.title}</DialogTitle>
              <DialogDescription>
                {cell.row.client_name ?? "No client (internal)"} · {longDay(cell.day)}
                {total > 0 && ` · ${hm(total)} in all`}
              </DialogDescription>
            </DialogHeader>

            {entries.length === 0 ? (
              <p className="text-muted-foreground text-sm">No time on this day yet.</p>
            ) : (
              <ul className="divide-y rounded-lg border">
                {entries.map((e) => (
                  <li key={e.id} className="p-3">
                    {editing === e.id ? (
                      <EntryEditor entry={e} onDone={() => setEditing(null)} />
                    ) : (
                      <div className="flex items-start gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="font-medium tabular-nums">{hm(e.minutes)}</p>
                          <p className="text-muted-foreground text-sm break-words">{e.note || "No note"}</p>
                        </div>
                        {isTask && editable && !e.locked ? (
                          confirming === e.id ? (
                            <div className="flex shrink-0 items-center gap-2">
                              <span className="text-sm">Delete?</span>
                              <Button size="sm" variant="outline" onClick={() => setConfirming(null)}>No</Button>
                              <Button size="sm" variant="destructive" disabled={del.isPending} onClick={() => void remove(e.id)}>Delete</Button>
                            </div>
                          ) : (
                            <div className="flex shrink-0 gap-1">
                              <Button size="icon" variant="ghost" aria-label={`Change ${hm(e.minutes)} entry`} onClick={() => setEditing(e.id)}>
                                <Pencil className="size-4" />
                              </Button>
                              <Button size="icon" variant="ghost" aria-label={`Delete ${hm(e.minutes)} entry`} onClick={() => setConfirming(e.id)}>
                                <Trash2 className="size-4" />
                              </Button>
                            </div>
                          )
                        ) : (
                          isTask &&
                          e.locked && (
                            <span className="text-muted-foreground flex shrink-0 items-center gap-1 text-xs">
                              <Lock className="size-3.5" aria-hidden /> Payout approved
                            </span>
                          )
                        )}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {!isTask && (
              <p className="text-muted-foreground text-sm">
                Workspace time is changed on the work item itself.{" "}
                {cell.row.ref_key && (
                  <Link className="text-primary hover:underline" href={`/projects/${cell.row.ref_key.slice(0, cell.row.ref_key.lastIndexOf("-"))}/items/${cell.row.ref_key.slice(cell.row.ref_key.lastIndexOf("-") + 1)}`}>
                    Open {cell.row.ref_key}
                  </Link>
                )}
              </p>
            )}

            <DialogFooter>
              <Button variant="outline" onClick={close}>Close</Button>
              {isTask && editable && (
                <Button onClick={() => onAddMore(cell.row, cell.day)}>
                  <Plus className="size-4" /> Add time
                </Button>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
