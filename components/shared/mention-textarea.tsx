"use client";

import { AtSign, Hash } from "lucide-react";
import Link from "next/link";
import { Fragment, useId, useMemo, useRef, useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import { formatPeriod, initials } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Someone who can be @mentioned in a conversation. */
export interface MentionPerson {
  user_id: number;
  full_name: string;
  /** Team role (cfo, finance_manager, …) or client role (owner, member). */
  role?: string;
  kind?: "team" | "client";
}

/** A task that can be #referenced in a conversation, or that a message references. */
export interface TaskRefItem {
  id: number;
  title: string;
  /** YYYY-MM */
  period: string;
  status: "todo" | "in_progress" | "submitted" | "returned" | "approved";
}

const ROLE_LABEL: Record<string, string> = {
  cfo: "CFO",
  finance_manager: "Finance manager",
  reviewer: "Reviewer",
  bookkeeper: "Bookkeeper",
  owner: "Company owner",
  member: "Company member",
};
const roleOf = (p: MentionPerson) => (p.role ? ROLE_LABEL[p.role] ?? p.role : p.kind === "client" ? "Client" : "Team");

/** Task status in words. Clients see a returned task as still in progress, as everywhere else in their portal. */
const TASK_STATUS: Record<TaskRefItem["status"], string> = { todo: "To do", in_progress: "In progress", submitted: "In review", returned: "Returned", approved: "Done" };
export const taskStatusLabel = (status: TaskRefItem["status"], clientView = false) => (clientView && status === "returned" ? "In progress" : TASK_STATUS[status]);

/** The words after "#": the title plus its month, because the same task repeats every month. */
export const taskLabel = (t: Pick<TaskRefItem, "title" | "period">) => `${t.title} (${formatPeriod(t.period)})`;

/** The ids of the people whose "@Full Name" appears in the text (what the API stores as mentions). */
export const mentionIdsIn = (text: string, people: MentionPerson[]) => people.filter((p) => text.includes(`@${p.full_name}`)).map((p) => p.user_id);

/** The ids of the tasks whose "#Title (Mon YYYY)" appears in the text (what the API stores as task references). */
export const taskIdsIn = (text: string, tasks: TaskRefItem[]) => tasks.filter((t) => text.includes(`#${taskLabel(t)}`)).map((t) => t.id);

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** What clicking a task chip does: go to a page, or run an action (e.g. open the task panel). */
export type TaskChipAction = (t: TaskRefItem) => { href: string } | { onClick: () => void } | null;

/**
 * Message text with each @mention and #task shown as a chip. `onDark` for text on a coloured bubble. Task chips link
 * through `taskAction`; without it they're plain labels.
 */
export function MentionText({
  body,
  mentions,
  tasks = [],
  taskAction,
  clientView,
  onDark,
}: {
  body: string;
  mentions: { user_id: number; full_name: string }[];
  tasks?: TaskRefItem[];
  taskAction?: TaskChipAction;
  clientView?: boolean;
  onDark?: boolean;
}) {
  if (!mentions.length && !tasks.length) return <>{body}</>;
  const byLabel = new Map(tasks.map((t) => [`#${taskLabel(t)}`, t]));
  const tokens = [...new Set([...mentions.map((m) => `@${m.full_name}`), ...byLabel.keys()])].sort((a, b) => b.length - a.length);
  const parts = body.split(new RegExp(`(${tokens.map(escapeRe).join("|")})`, "g"));
  const chip = onDark ? "bg-primary-foreground/15 text-primary-foreground ring-1 ring-primary-foreground/25" : "bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-200";
  return (
    <>
      {parts.map((part, i) => {
        if (i % 2 === 0) return <Fragment key={i}>{part}</Fragment>;
        const task = byLabel.get(part);
        if (!task) return <span key={i} className={cn("rounded px-1 py-px font-medium", chip)}>{part}</span>;
        const action = taskAction?.(task) ?? null;
        const taskChip = cn(
          "inline-flex items-baseline gap-1 rounded px-1 py-px font-medium",
          onDark ? "bg-primary-foreground/15 text-primary-foreground ring-1 ring-primary-foreground/25" : "bg-violet-100 text-violet-800 dark:bg-violet-900/50 dark:text-violet-200",
          action && "underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:outline-none",
        );
        const content = (
          <>
            {part}
            <span className="text-[0.85em] font-normal opacity-80">· {taskStatusLabel(task.status, clientView)}</span>
          </>
        );
        const title = `Open the task: ${task.title}`;
        if (action && "href" in action) return <Link key={i} href={action.href} className={taskChip} title={title}>{content}</Link>;
        if (action) return <button key={i} type="button" onClick={action.onClick} className={cn(taskChip, "cursor-pointer text-left")} title={title}>{content}</button>;
        return <span key={i} className={taskChip}>{content}</span>;
      })}
    </>
  );
}

type Trigger = { char: "@" | "#"; at: number; query: string };
type Option = { kind: "person"; person: MentionPerson } | { kind: "task"; task: TaskRefItem };

/**
 * A textarea with autocomplete for @mentions (people) and #task references: typing "@" or "#" opens a list; ↑/↓ choose,
 * Enter or Tab inserts "@Full Name" or "#Task title (Mon YYYY)". With `onSubmit`, Enter sends (Shift+Enter for a new
 * line) when the list isn't open.
 */
export function MentionTextarea({
  value,
  onChange,
  people,
  tasks = [],
  clientView,
  onSubmit,
  className,
  rows = 3,
  ...props
}: Omit<React.ComponentProps<typeof Textarea>, "value" | "onChange" | "onSubmit"> & {
  value: string;
  onChange: (value: string) => void;
  people: MentionPerson[];
  /** Tasks that can be #referenced here; none = no "#" list. */
  tasks?: TaskRefItem[];
  clientView?: boolean;
  onSubmit?: () => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const listId = useId();
  /** The "@query" or "#query" being typed: which character, where it is, and the text after it. */
  const [trigger, setTrigger] = useState<Trigger | null>(null);
  const [active, setActive] = useState(0);

  const matches = useMemo<Option[]>(() => {
    if (!trigger) return [];
    const q = trigger.query.toLowerCase().trim();
    if (trigger.char === "@") {
      return people
        .filter((p) => !q || p.full_name.toLowerCase().split(/\s+/).some((w) => w.startsWith(q)) || p.full_name.toLowerCase().startsWith(q))
        .slice(0, 8)
        .map((person) => ({ kind: "person", person }));
    }
    const words = q.split(/\s+/).filter(Boolean);
    return tasks
      .filter((t) => words.every((w) => taskLabel(t).toLowerCase().includes(w)))
      .slice(0, 8)
      .map((task) => ({ kind: "task", task }));
  }, [people, tasks, trigger]);
  const open = !!trigger && matches.length > 0;

  const detect = (text: string, caret: number) => {
    const before = text.slice(0, caret);
    const at = /(^|\s)@([^@\n]{0,30})$/.exec(before);
    const hash = tasks.length ? /(^|\s)#([^#\n]{0,40})$/.exec(before) : null;
    // The nearer of the two to the caret is the one being typed.
    const m = at && hash ? (at.index > hash.index ? { r: at, char: "@" as const } : { r: hash, char: "#" as const }) : at ? { r: at, char: "@" as const } : hash ? { r: hash, char: "#" as const } : null;
    if (!m) return setTrigger(null);
    setTrigger({ char: m.char, at: caret - m.r[2]!.length - 1, query: m.r[2]!.trimStart() });
    setActive(0);
  };

  const insert = (o: Option) => {
    if (!trigger) return;
    const el = ref.current;
    const caret = el?.selectionStart ?? value.length;
    const token = o.kind === "person" ? `@${o.person.full_name} ` : `#${taskLabel(o.task)} `;
    const next = value.slice(0, trigger.at) + token + value.slice(caret);
    onChange(next);
    setTrigger(null);
    const pos = trigger.at + token.length;
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(pos, pos);
    });
  };

  /** The "@" and "#" buttons: start a mention or a task reference at the caret. */
  const start = (char: "@" | "#") => {
    const el = ref.current;
    const caret = el?.selectionStart ?? value.length;
    const needsSpace = caret > 0 && !/\s/.test(value[caret - 1] ?? "");
    const next = `${value.slice(0, caret)}${needsSpace ? " " : ""}${char}${value.slice(caret)}`;
    const pos = caret + (needsSpace ? 2 : 1);
    onChange(next);
    setTrigger({ char, at: pos - 1, query: "" });
    setActive(0);
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(pos, pos);
    });
  };

  const buttons = [
    people.length > 0 && { char: "@" as const, label: "Mention someone", Icon: AtSign },
    tasks.length > 0 && { char: "#" as const, label: "Reference a task", Icon: Hash },
  ].filter(Boolean) as { char: "@" | "#"; label: string; Icon: typeof AtSign }[];

  return (
    <div className="relative">
      <Textarea
        ref={ref}
        rows={rows}
        value={value}
        className={cn(buttons.length > 1 ? "pr-16" : "pr-10", className)}
        role="combobox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-autocomplete="list"
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        onChange={(e) => {
          onChange(e.target.value);
          detect(e.target.value, e.target.selectionStart);
        }}
        onClick={(e) => detect(value, e.currentTarget.selectionStart)}
        onBlur={() => setTimeout(() => setTrigger(null), 120)}
        onKeyDown={(e) => {
          if (open) {
            if (e.key === "ArrowDown") return e.preventDefault(), setActive((a) => (a + 1) % matches.length);
            if (e.key === "ArrowUp") return e.preventDefault(), setActive((a) => (a - 1 + matches.length) % matches.length);
            if (e.key === "Enter" || e.key === "Tab") return e.preventDefault(), insert(matches[active]!);
            if (e.key === "Escape") return e.preventDefault(), setTrigger(null);
          }
          if (onSubmit && e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            onSubmit();
          }
        }}
        {...props}
      />
      {buttons.length > 0 && (
        <div className="absolute top-2 right-2 flex gap-0.5">
          {buttons.map(({ char, label, Icon }) => (
            <button
              key={char}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => start(char)}
              title={label}
              aria-label={label}
              className="text-muted-foreground hover:text-foreground hover:bg-muted rounded-md p-1"
            >
              <Icon className="size-4" />
            </button>
          ))}
        </div>
      )}
      {open && (
        <div className="bg-popover text-popover-foreground absolute bottom-full left-0 z-50 mb-2 w-80 max-w-full overflow-hidden rounded-xl border shadow-lg">
          <p className="text-muted-foreground border-b px-3 py-2 text-xs font-medium">{trigger?.char === "@" ? "Mention someone" : "Reference a task"}</p>
          <ul id={listId} role="listbox" aria-label={trigger?.char === "@" ? "People to mention" : "Tasks to reference"} className="max-h-64 overflow-y-auto py-1">
            {matches.map((o, i) => (
              <li
                key={o.kind === "person" ? `p${o.person.user_id}` : `t${o.task.id}`}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseDown={(e) => e.preventDefault()}
                onMouseEnter={() => setActive(i)}
                onClick={() => insert(o)}
                className={cn("flex cursor-pointer items-center gap-2.5 px-3 py-2 text-sm", i === active && "bg-muted")}
              >
                {o.kind === "person" ? (
                  <>
                    <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold", o.person.kind === "client" ? "bg-amber-100 text-amber-800" : "bg-primary/15 text-primary")}>
                      {initials(o.person.full_name)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{o.person.full_name}</span>
                      <span className="text-muted-foreground block truncate text-xs">{roleOf(o.person)}</span>
                    </span>
                  </>
                ) : (
                  <>
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-violet-100 text-violet-800 dark:bg-violet-900/50 dark:text-violet-200">
                      <Hash className="size-3.5" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{o.task.title}</span>
                      <span className="text-muted-foreground block truncate text-xs">
                        {formatPeriod(o.task.period)} · {taskStatusLabel(o.task.status, clientView)}
                      </span>
                    </span>
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
