import { ChevronDown, ChevronsUp, ChevronUp, Equal, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** The one priority scale for tasks and client requests, most urgent first (workspace items are shown on it too). */
export const PRIORITIES = ["urgent", "high", "medium", "low"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const PRIORITY_LABEL: Record<Priority, string> = { urgent: "Urgent", high: "High", medium: "Medium", low: "Low" };

const STYLE: Record<Priority, { icon: LucideIcon; tone: string; pill: string }> = {
  urgent: { icon: ChevronsUp, tone: "text-red-600 dark:text-red-400", pill: "bg-red-50 text-red-700 ring-red-200 dark:bg-red-500/10 dark:text-red-300 dark:ring-red-500/30" },
  high: { icon: ChevronUp, tone: "text-orange-600 dark:text-orange-400", pill: "bg-orange-50 text-orange-700 ring-orange-200 dark:bg-orange-500/10 dark:text-orange-300 dark:ring-orange-500/30" },
  medium: { icon: Equal, tone: "text-amber-500", pill: "bg-muted text-muted-foreground ring-border" },
  low: { icon: ChevronDown, tone: "text-sky-600 dark:text-sky-400", pill: "bg-muted text-muted-foreground ring-border" },
};

export const PRIORITY_OPTIONS = PRIORITIES.map((p) => ({ value: p, label: PRIORITY_LABEL[p] }));

/** Icon + label. `pill` draws it as a badge (Urgent and High stand out; Medium and Low stay quiet). */
export function PriorityBadge({ priority, pill, className }: { priority: Priority; pill?: boolean; className?: string }) {
  const { icon: Icon, tone, pill: pillTone } = STYLE[priority] ?? STYLE.medium;
  return (
    <span
      className={cn("inline-flex items-center gap-1 text-xs whitespace-nowrap", pill && cn("rounded-full px-2 py-0.5 font-medium ring-1 ring-inset", pillTone), className)}
      title={`${PRIORITY_LABEL[priority]} priority`}
    >
      <Icon className={cn("size-3.5 shrink-0", tone)} aria-hidden />
      {PRIORITY_LABEL[priority]}
    </span>
  );
}
