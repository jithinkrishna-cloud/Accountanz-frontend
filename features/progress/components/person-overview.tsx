"use client";

import {
  ArrowRight,
  BriefcaseBusiness,
  CalendarDays,
  CheckCheck,
  CircleCheck,
  Clock3,
  Flag,
  Gauge,
  ListTodo,
  PieChart,
  TrendingUp,
  Undo2,
  Users,
} from "lucide-react";
import { useState } from "react";
import { TaskDetailSheet } from "@/features/tasks/components/task-detail-sheet";
import {
  formatDate,
  formatLocalDateTime,
  formatPeriod,
  humanize,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PersonProgress, PersonTaskView } from "../types/progress.types";

// ── Building blocks ──

type Tone = "blue" | "violet" | "amber" | "emerald" | "red" | "slate";
const CHIP: Record<Tone, string> = {
  blue: "bg-blue-100 text-blue-600 dark:bg-blue-500/15 dark:text-blue-300",
  violet:
    "bg-violet-100 text-violet-600 dark:bg-violet-500/15 dark:text-violet-300",
  amber: "bg-amber-100 text-amber-600 dark:bg-amber-500/15 dark:text-amber-300",
  emerald:
    "bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300",
  red: "bg-red-100 text-red-600 dark:bg-red-500/15 dark:text-red-300",
  slate: "bg-muted text-muted-foreground",
};
const DOT: Record<Tone, string> = {
  blue: "bg-blue-500",
  violet: "bg-violet-500",
  amber: "bg-amber-500",
  emerald: "bg-emerald-500",
  red: "bg-red-500",
  slate: "bg-muted-foreground",
};
const BAR: Record<Tone, string> = {
  blue: "bg-blue-600",
  violet: "bg-violet-500",
  amber: "bg-amber-400",
  emerald: "bg-emerald-500",
  red: "bg-red-500",
  slate: "bg-muted-foreground",
};

function IconChip({
  icon: Icon,
  tone,
}: {
  icon: React.ElementType;
  tone: Tone;
}) {
  return (
    <span
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-lg",
        CHIP[tone],
      )}
    >
      <Icon className="size-4" aria-hidden />
    </span>
  );
}

function Card({
  title,
  icon,
  tone,
  badge,
  action,
  children,
  className,
}: {
  title: string;
  icon: React.ElementType;
  tone: Tone;
  badge?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "bg-card min-w-0 rounded-2xl border p-5 shadow-xs",
        className,
      )}
    >
      <header className="mb-4 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <IconChip icon={icon} tone={tone} />
          <h2 className="truncate font-semibold">{title}</h2>
          {badge != null && (
            <span className="bg-muted text-muted-foreground rounded-full px-2 py-0.5 text-xs font-medium tabular-nums">
              {badge}
            </span>
          )}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

function Stat({
  icon,
  tone,
  label,
  value,
  sub,
  progress,
  onClick,
}: {
  icon: React.ElementType;
  tone: Tone;
  label: string;
  value: React.ReactNode;
  sub: React.ReactNode;
  progress?: number;
  onClick?: () => void;
}) {
  const body = (
    <>
      <div className="flex items-center gap-2.5">
        <IconChip icon={icon} tone={tone} />
        <p className="text-sm font-medium">{label}</p>
      </div>
      <p className="mt-4 text-3xl font-semibold tracking-tight tabular-nums">
        {value}
      </p>
      {progress != null && (
        <div
          className="bg-background/80 mt-3 h-1.5 overflow-hidden rounded-full dark:bg-white/10"
          role="progressbar"
          aria-valuenow={Math.round(progress)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={label}
        >
          <div
            className={cn("h-full rounded-full", BAR[tone])}
            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          />
        </div>
      )}
      <p className="text-muted-foreground mt-2 text-xs">{sub}</p>
    </>
  );
  const cls =
    "bg-muted/50 flex h-full flex-col items-stretch justify-start rounded-2xl p-5 text-left dark:bg-white/[0.04]";
  return onClick ? (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        cls,
        "hover:bg-muted/80 focus-visible:ring-ring transition-colors focus-visible:ring-2 focus-visible:outline-none dark:hover:bg-white/[0.07]",
      )}
    >
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function Pill({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  const t: Record<Tone, string> = {
    blue: "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
    violet:
      "bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
    amber:
      "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300",
    emerald:
      "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
    red: "bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300",
    slate: "bg-muted text-muted-foreground",
  };
  return (
    <span
      className={cn(
        "inline-flex rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        t[tone],
      )}
    >
      {children}
    </span>
  );
}

const shortMonth = (p: string) => formatPeriod(p).split(" ")[0]!.slice(0, 3);

// ── Charts (plain SVG, sized by their container) ──

/** Line + soft area, a labelled point per month. */
function AreaChart({
  points,
  label,
}: {
  points: { x: string; y: number }[];
  label: string;
}) {
  const W = 520,
    H = 200,
    L = 30,
    R = 12,
    T = 22,
    B = 26;
  const max = Math.max(4, ...points.map((p) => p.y));
  const step = Math.ceil(max / 4);
  const top = step * 4;
  const x = (i: number) =>
    L +
    (points.length === 1
      ? (W - L - R) / 2
      : (i * (W - L - R)) / (points.length - 1));
  const y = (v: number) => T + (H - T - B) * (1 - v / top);
  const line = points
    .map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.y)}`)
    .join(" ");
  const area = `${line} L${x(points.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="h-auto w-full"
      role="img"
      aria-label={label}
    >
      <defs>
        <linearGradient id="az-area" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="rgb(37 99 235)" stopOpacity="0.22" />
          <stop offset="100%" stopColor="rgb(37 99 235)" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {[0, 1, 2, 3, 4].map((k) => (
        <g key={k}>
          <line
            x1={L}
            x2={W - R}
            y1={y(step * k)}
            y2={y(step * k)}
            className="stroke-border"
            strokeDasharray={k ? "3 4" : undefined}
          />
          <text
            x={L - 8}
            y={y(step * k) + 4}
            textAnchor="end"
            className="fill-muted-foreground text-[10px]"
          >
            {step * k}
          </text>
        </g>
      ))}
      <path d={area} fill="url(#az-area)" />
      <path
        d={line}
        fill="none"
        stroke="rgb(37 99 235)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {points.map((p, i) => (
        <g key={p.x}>
          <circle
            cx={x(i)}
            cy={y(p.y)}
            r="4"
            className="fill-card"
            stroke="rgb(37 99 235)"
            strokeWidth="2"
          />
          <text
            x={x(i)}
            y={y(p.y) - 10}
            textAnchor="middle"
            className="fill-foreground text-[11px] font-semibold"
          >
            {p.y}
          </text>
          <text
            x={x(i)}
            y={H - 6}
            textAnchor="middle"
            className="fill-muted-foreground text-[11px]"
          >
            {p.x}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** Small column chart; the latest month is highlighted. */
function Columns({
  bars,
  label,
  unit,
}: {
  bars: { x: string; y: number }[];
  label: string;
  unit: string;
}) {
  const max = Math.max(1, ...bars.map((b) => b.y));
  return (
    <div role="img" aria-label={label} className="flex h-36 items-end gap-2">
      {bars.map((b, i) => {
        const last = i === bars.length - 1;
        return (
          <div
            key={b.x}
            className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
          >
            <span
              className={cn(
                "text-[11px] font-semibold tabular-nums",
                last
                  ? "text-blue-600 dark:text-blue-300"
                  : "text-muted-foreground",
              )}
            >
              {b.y}
              {unit}
            </span>
            <div
              className={cn(
                "w-full max-w-9 rounded-md",
                last ? "bg-blue-600" : "bg-blue-200 dark:bg-blue-500/30",
              )}
              style={{ height: `${Math.max(4, (b.y / max) * 100)}%` }}
            />
            <span
              className={cn(
                "text-[11px]",
                last
                  ? "text-foreground font-semibold"
                  : "text-muted-foreground",
              )}
            >
              {b.x}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Donut with a legend of shares. */
function Donut({
  parts,
  label,
}: {
  parts: {
    label: string;
    value: number;
    color: string;
    icon: React.ElementType;
  }[];
  label: string;
}) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  const r = 34,
    c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="flex items-center gap-5">
      <svg
        viewBox="0 0 100 100"
        className="size-28 shrink-0 -rotate-90"
        role="img"
        aria-label={label}
      >
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          strokeWidth="14"
          className="stroke-muted"
        />
        {total > 0 &&
          parts.map((p) => {
            const len = (p.value / total) * c;
            const el = (
              <circle
                key={p.label}
                cx="50"
                cy="50"
                r={r}
                fill="none"
                strokeWidth="14"
                stroke={p.color}
                strokeDasharray={`${len} ${c - len}`}
                strokeDashoffset={-offset}
              />
            );
            offset += len;
            return el;
          })}
      </svg>
      <ul className="grid min-w-0 flex-1 gap-2.5 text-sm">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-2">
              <p.icon
                className="size-3.5 shrink-0"
                style={{ color: p.color }}
                aria-hidden
              />
              <span className="truncate">{p.label}</span>
            </span>
            <span className="font-semibold tabular-nums">
              {total ? Math.round((p.value / total) * 100) : 0}%
            </span>
          </li>
        ))}
        <li className="text-muted-foreground text-xs">
          {total} reviews, last 6 months
        </li>
      </ul>
    </div>
  );
}

// ── Daily task overview: one square per day of the month, coloured by its tasks ──

const DAY_STATES = [
  { key: "completed", label: "Completed", cls: "bg-emerald-500" },
  { key: "in_progress", label: "In progress", cls: "bg-blue-500" },
  { key: "overdue", label: "Overdue", cls: "bg-red-500" },
  { key: "not_started", label: "Not started", cls: "bg-violet-400" },
] as const;
type DayState = (typeof DAY_STATES)[number]["key"];
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** A day's colour: anything overdue wins, then work under way, then not started; all approved = completed. */
const dayState = (d: PersonProgress["daily"][number]): DayState | null =>
  d.overdue
    ? "overdue"
    : d.in_progress
      ? "in_progress"
      : d.not_started
        ? "not_started"
        : d.completed
          ? "completed"
          : null;

function DailyTaskOverview({
  daily,
  period,
}: {
  daily: PersonProgress["daily"];
  period: string;
}) {
  const [y, m] = period.split("-").map(Number) as [number, number];
  const days = new Date(y, m, 0).getDate();
  const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7; // Monday-first position of the 1st
  const weeks = Math.ceil((lead + days) / 7);
  const byDate = new Map(daily.map((d) => [d.date, d]));
  const totals = Object.fromEntries(
    DAY_STATES.map((s) => [s.key, daily.reduce((n, d) => n + d[s.key], 0)]),
  ) as Record<DayState, number>;
  // Fixed-size squares, the week columns spread across the card.
  const cols = { gridTemplateColumns: `repeat(${weeks}, 1.75rem)`, justifyContent: "space-between" };

  const cell = (week: number, weekday: number) => {
    const day = week * 7 + weekday - lead + 1;
    if (day < 1 || day > days)
      return <span key={weekday} className="size-7" aria-hidden />;
    const date = `${period}-${String(day).padStart(2, "0")}`;
    const d = byDate.get(date);
    const state = d ? dayState(d) : null;
    const tip = d
      ? DAY_STATES.filter((s) => d[s.key])
          .map((s) => `${d[s.key]} ${s.label.toLowerCase()}`)
          .join(", ")
      : "No tasks due";
    return (
      <span
        key={weekday}
        title={`${formatDate(date)}: ${tip}`}
        className={cn(
          "size-7 rounded-md transition-transform hover:scale-110",
          state
            ? DAY_STATES.find((s) => s.key === state)!.cls
            : "bg-muted dark:bg-white/[0.06]",
        )}
      />
    );
  };

  return (
    <Card
      title="Daily task overview"
      icon={CalendarDays}
      tone="blue"
      action={
        <span className="bg-muted rounded-lg px-2.5 py-1 text-xs font-medium">
          {formatPeriod(period)}
        </span>
      }
    >
      <p className="text-muted-foreground -mt-2 mb-4 text-xs">
        Their tasks by due date. Hover a day to see its tasks.
      </p>
      <div className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-3">
        <div
          className="grid gap-1.5"
          style={{ gridTemplateRows: "repeat(7, 1.75rem)" }}
        >
          {WEEKDAYS.map((w) => (
            <span
              key={w}
              className="text-muted-foreground flex items-center text-xs"
            >
              {w}
            </span>
          ))}
        </div>
        <div
          className="grid gap-1.5"
          style={cols}
          role="img"
          aria-label={`Tasks due each day in ${formatPeriod(period)}`}
        >
          {Array.from({ length: weeks }, (_, w) => (
            <div key={w} className="grid gap-1.5">
              {WEEKDAYS.map((_, wd) => cell(w, wd))}
            </div>
          ))}
        </div>
        <span />
        <div
          className="text-muted-foreground mt-2 grid text-center text-xs"
          style={cols}
        >
          {Array.from({ length: weeks }, (_, w) => (
            <span key={w} className="flex justify-center whitespace-nowrap">Week {w + 1}</span>
          ))}
        </div>
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-y-4 border-t pt-4 sm:grid-cols-4 sm:divide-x">
        {DAY_STATES.map((s) => (
          <div key={s.key} className="px-3 first:pl-0">
            <dt className="flex items-center gap-1.5 text-xs font-medium">
              <span
                className={cn("size-2.5 rounded-[3px]", s.cls)}
                aria-hidden
              />
              {s.label}
            </dt>
            <dd className="mt-1.5">
              <span className="text-xl font-semibold tabular-nums">
                {totals[s.key]}
              </span>{" "}
              <span className="text-muted-foreground text-xs">tasks</span>
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

// ── The Overview tab ──

const LinkButton = ({
  onClick,
  children,
}: {
  onClick: () => void;
  children: React.ReactNode;
}) => (
  <button
    type="button"
    onClick={onClick}
    className="text-muted-foreground hover:text-foreground inline-flex shrink-0 items-center gap-1 text-xs font-medium"
  >
    {children} <ArrowRight className="size-3" aria-hidden />
  </button>
);

/** One person at a glance: how far this month is, where their clients stand, what needs attention, recent decisions. */
export function PersonOverview({
  data,
  showTasks,
  showClients,
}: {
  data: PersonProgress;
  showTasks: (v: PersonTaskView) => void;
  showClients: () => void;
}) {
  const [openTask, setOpenTask] = useState<number | null>(null);
  const { person: p, trend, open_tasks, recent_reviews, clients } = data;
  const month = formatPeriod(data.period);

  const monthTotal = clients.reduce((s, c) => s + c.period_total, 0);
  const monthDone = clients.reduce((s, c) => s + c.period_approved, 0);
  const avgHours = trend.length
    ? Math.round((trend.reduce((s, t) => s + t.hours, 0) / trend.length) * 10) /
      10
    : 0;
  const approvedSum = trend.reduce((s, t) => s + t.approved, 0);
  const returnedSum = trend.reduce((s, t) => s + t.returned, 0);

  // Clients most in need first: overdue, then waiting for review, then least done.
  const clientRows = [...clients].sort(
    (a, b) =>
      b.overdue - a.overdue ||
      b.awaiting_review - a.awaiting_review ||
      a.period_approved / (a.period_total || 1) -
        b.period_approved / (b.period_total || 1),
  );
  const clientTone = (c: (typeof clients)[number]): Tone =>
    c.overdue
      ? "red"
      : c.awaiting_review
        ? "amber"
        : c.period_total && c.period_approved === c.period_total
          ? "emerald"
          : "blue";

  const taskPill = (t: (typeof open_tasks)[number]) =>
    t.overdue ? (
      <Pill tone="red">Overdue</Pill>
    ) : t.status === "submitted" ? (
      <Pill tone="violet">In review</Pill>
    ) : t.status === "returned" ? (
      <Pill tone="amber">Returned</Pill>
    ) : t.status === "in_progress" ? (
      <Pill tone="blue">In progress</Pill>
    ) : (
      <Pill tone="slate">{humanize(t.status)}</Pill>
    );

  return (
    <>
      {/* Headline numbers */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat
          icon={Gauge}
          tone="blue"
          label="Month complete"
          value={
            <>
              {monthDone}
              <span className="text-muted-foreground text-lg font-medium">
                {" "}
                of {monthTotal}
              </span>
            </>
          }
          sub={`Tasks approved for ${month}`}
          progress={monthTotal ? (monthDone / monthTotal) * 100 : 0}
          onClick={() => showTasks("approved")}
        />
        <Stat
          icon={ListTodo}
          tone="violet"
          label="Open tasks"
          value={p.open_tasks}
          sub={
            <>
              <span
                className={
                  p.overdue ? "text-destructive font-medium" : undefined
                }
              >
                {p.overdue} overdue
              </span>{" "}
              · {p.awaiting_review} awaiting review
            </>
          }
          onClick={() => showTasks("open")}
        />
        <Stat
          icon={Clock3}
          tone="amber"
          label="Hours logged"
          value={
            <>
              {p.hours}
              <span className="text-muted-foreground text-lg font-medium">
                {" "}
                h
              </span>
            </>
          }
          sub={`Average ${avgHours} h a month`}
        />
        <Stat
          icon={CheckCheck}
          tone="emerald"
          label="Approval rate"
          value={p.approval_rate == null ? "—" : `${p.approval_rate}%`}
          sub={`${p.approved} approved · ${p.returned} returned in ${shortMonth(data.period)}`}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {/* Left column */}
        <div className="grid content-start gap-4">
          <Card
            title="Clients this month"
            icon={Users}
            tone="red"
            badge={clients.length}
            action={<LinkButton onClick={showClients}>All clients</LinkButton>}
          >
            {clientRows.length === 0 ? (
              <p className="text-muted-foreground py-6 text-center text-sm">
                No active clients.
              </p>
            ) : (
              <ul className="grid gap-2.5">
                {clientRows.slice(0, 5).map((c) => {
                  const pct = c.period_total
                    ? Math.round((c.period_approved / c.period_total) * 100)
                    : 0;
                  const tone = clientTone(c);
                  return (
                    <li
                      key={c.client_id}
                      className="rounded-xl border px-4 py-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <p className="flex min-w-0 items-center gap-2 text-sm font-medium">
                          <span
                            className={cn(
                              "size-2 shrink-0 rounded-full",
                              DOT[tone],
                            )}
                            aria-hidden
                          />
                          <span className="truncate">{c.client_name}</span>
                        </p>
                        <p className="shrink-0 text-sm tabular-nums">
                          <span className="text-muted-foreground">
                            {c.period_approved}/{c.period_total}
                          </span>{" "}
                          <span className="font-semibold">
                            {c.period_total ? `${pct}%` : "—"}
                          </span>
                        </p>
                      </div>
                      <div className="bg-muted mt-2 h-1.5 overflow-hidden rounded-full">
                        <div
                          className={cn("h-full rounded-full", BAR[tone])}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className="text-muted-foreground mt-1.5 text-xs">
                        {c.roles.map(humanize).join(", ")} · {c.open_tasks} open
                        {c.overdue > 0 && (
                          <span className="text-destructive font-medium">
                            {" "}
                            · {c.overdue} overdue
                          </span>
                        )}
                        {c.awaiting_review > 0 && (
                          <> · {c.awaiting_review} awaiting review</>
                        )}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card
            title="Approved tasks over time"
            icon={TrendingUp}
            tone="blue"
            action={
              <span className="text-muted-foreground text-xs">
                Last 6 months
              </span>
            }
          >
            <AreaChart
              label="Approved tasks per month"
              points={trend.map((t) => ({
                x: shortMonth(t.month),
                y: t.approved,
              }))}
            />
          </Card>
        </div>

        {/* Right column */}
        <div className="grid content-start gap-4">
          <Card
            title="Needs attention"
            icon={BriefcaseBusiness}
            tone="violet"
            badge={open_tasks.length}
            action={
              <LinkButton onClick={() => showTasks("open")}>
                All tasks
              </LinkButton>
            }
          >
            {open_tasks.length === 0 ? (
              <p className="text-muted-foreground py-6 text-center text-sm">
                Nothing open. All their tasks are approved.
              </p>
            ) : (
              <div className="-mx-1 overflow-x-auto">
                <table className="w-full table-fixed text-sm">
                  <thead>
                    <tr className="bg-muted/60 text-muted-foreground text-left text-xs">
                      <th className="rounded-l-lg px-3 py-2 font-medium">
                        Task
                      </th>
                      <th className="w-28 px-3 py-2 font-medium">Status</th>
                      <th className="w-28 rounded-r-lg px-3 py-2 text-right font-medium">
                        Due
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {open_tasks.slice(0, 6).map((t) => (
                      <tr
                        key={t.id}
                        onClick={() => setOpenTask(t.id)}
                        className="hover:bg-muted/40 cursor-pointer"
                      >
                        <td className="px-3 py-2.5">
                          <button
                            type="button"
                            onClick={() => setOpenTask(t.id)}
                            className="block w-full truncate text-left font-medium focus-visible:underline focus-visible:outline-none"
                          >
                            {t.title}
                          </button>
                          <p className="text-muted-foreground truncate text-xs">
                            {t.client_name} · {formatPeriod(t.period)}
                          </p>
                        </td>
                        <td className="px-3 py-2.5">{taskPill(t)}</td>
                        <td
                          className={cn(
                            "px-3 py-2.5 text-right text-xs whitespace-nowrap tabular-nums",
                            t.overdue
                              ? "text-destructive font-medium"
                              : "text-muted-foreground",
                          )}
                        >
                          {t.due_date ? formatDate(t.due_date) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <div className="grid gap-4 sm:grid-cols-2">
            <Card title="Hours by month" icon={Clock3} tone="amber">
              <Columns
                label="Hours logged per month"
                unit=""
                bars={trend.map((t) => ({
                  x: shortMonth(t.month),
                  y: Math.round(t.hours),
                }))}
              />
            </Card>
            <Card title="Review outcomes" icon={PieChart} tone="emerald">
              <Donut
                label="Approved versus returned, last 6 months"
                parts={[
                  {
                    label: "Approved",
                    value: approvedSum,
                    color: "rgb(37 99 235)",
                    icon: CircleCheck,
                  },
                  {
                    label: "Returned",
                    value: returnedSum,
                    color: "rgb(245 158 11)",
                    icon: Undo2,
                  },
                ]}
              />
            </Card>
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <DailyTaskOverview daily={data.daily} period={data.period} />
        <Card title="Recent reviews" icon={Flag} tone="amber">
          {recent_reviews.length === 0 ? (
            <p className="text-muted-foreground py-6 text-center text-sm">
              No reviews yet.
            </p>
          ) : (
            <ul className="-my-1 divide-y">
              {recent_reviews.slice(0, 5).map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => setOpenTask(r.task_id)}
                    className="hover:bg-muted/40 -mx-2 flex w-[calc(100%+1rem)] items-start gap-3 rounded-lg px-2 py-2.5 text-left"
                  >
                    {r.decision === "approved" ? (
                      <CircleCheck
                        className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                        aria-label="Approved"
                      />
                    ) : (
                      <Undo2
                        className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400"
                        aria-label="Returned"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">
                        {r.task_title}
                      </p>
                      <p className="text-muted-foreground truncate text-xs">
                        {r.decision === "approved" ? "Approved" : "Returned"}
                        {r.reviewer_name && ` by ${r.reviewer_name}`} ·{" "}
                        {r.client_name}
                      </p>
                      {r.comments && (
                        <p className="text-muted-foreground mt-1 line-clamp-2 text-xs italic">
                          &ldquo;{r.comments}&rdquo;
                        </p>
                      )}
                    </div>
                    <span className="text-muted-foreground shrink-0 text-xs whitespace-nowrap">
                      {formatLocalDateTime(r.created_at).split(",")[0]}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <TaskDetailSheet
        portal="admin"
        taskId={openTask}
        onClose={() => setOpenTask(null)}
      />
    </>
  );
}
