"use client";

import { Bell, BellOff, Briefcase, CalendarClock, CheckSquare, ClipboardCheck, FileText, MessageSquare, Receipt, ShieldAlert, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { parseUtc } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useInbox, useMarkRead, useUnreadCount } from "../hooks/use-inbox";
import type { InboxItem, NotificationCategory } from "../services/inbox-service";

const CATEGORY: Record<NotificationCategory, { icon: LucideIcon; tone: string }> = {
  task: { icon: CheckSquare, tone: "bg-sky-500/10 text-sky-600 dark:text-sky-400" },
  review: { icon: ClipboardCheck, tone: "bg-violet-500/10 text-violet-600 dark:text-violet-400" },
  document: { icon: FileText, tone: "bg-amber-500/10 text-amber-600 dark:text-amber-400" },
  message: { icon: MessageSquare, tone: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" },
  compliance: { icon: ShieldAlert, tone: "bg-red-500/10 text-red-600 dark:text-red-400" },
  meeting: { icon: CalendarClock, tone: "bg-indigo-500/10 text-indigo-600 dark:text-indigo-400" },
  billing: { icon: Receipt, tone: "bg-teal-500/10 text-teal-600 dark:text-teal-400" },
  admin: { icon: Briefcase, tone: "bg-muted text-muted-foreground" },
};

/** "Just now", "10 minutes ago", "3 hours ago", "Yesterday", then a date. */
function ago(utc: string) {
  const d = parseUtc(utc);
  const mins = Math.round((Date.now() - d.getTime()) / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} minute${mins === 1 ? "" : "s"} ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  if (hours < 48) return "Yesterday";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
}

const isToday = (utc: string) => parseUtc(utc).toDateString() === new Date().toDateString();

function Row({ n, onOpen }: { n: InboxItem; onOpen: (n: InboxItem) => void }) {
  const { icon: Icon, tone } = CATEGORY[n.category] ?? CATEGORY.admin;
  const unread = !n.read_at;
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(n)}
        className={cn("hover:bg-accent focus-visible:bg-accent flex w-full gap-3 rounded-md px-3 py-2.5 text-left outline-none transition-colors", unread && "bg-primary/[0.04]")}
      >
        <span className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full", tone)}>
          <Icon className="size-4" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className={cn("line-clamp-2 text-sm", unread ? "font-medium" : "text-foreground/80")}>{n.title}</span>
          {n.body && <span className="text-muted-foreground mt-0.5 line-clamp-2 text-xs">{n.body}</span>}
          <span className="text-muted-foreground mt-1 block text-[11px]">{ago(n.created_at)}</span>
        </span>
        {unread && <span className="bg-primary mt-2 size-2 shrink-0 rounded-full" aria-label="Unread" />}
      </button>
    </li>
  );
}

/** Top-bar bell: unread badge, and the signed-in user's notifications newest first. Same in every portal. */
export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const count = useUnreadCount().data ?? 0;
  const inbox = useInbox(open);
  const mark = useMarkRead();
  const items = inbox.data?.pages.flatMap((p) => p.items) ?? [];
  const today = items.filter((n) => isToday(n.created_at));
  const earlier = items.filter((n) => !isToday(n.created_at));

  const openItem = (n: InboxItem) => {
    if (!n.read_at) mark.mutate(n.id);
    if (n.link) {
      setOpen(false);
      router.push(n.link);
    }
  };

  const group = (label: string, list: InboxItem[]) =>
    list.length > 0 && (
      <section key={label}>
        <p className="text-muted-foreground px-3 pt-3 pb-1 text-[11px] font-medium tracking-wide uppercase">{label}</p>
        <ul className="grid gap-0.5">
          {list.map((n) => (
            <Row key={n.id} n={n} onOpen={openItem} />
          ))}
        </ul>
      </section>
    );

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={count ? `Notifications, ${count} unread` : "Notifications"}>
          <Bell className="size-5" aria-hidden />
          {count > 0 && (
            <span className="bg-destructive ring-background absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-none font-semibold text-white ring-2">
              {count > 99 ? "99+" : count}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={10} className="flex max-h-[min(36rem,var(--radix-dropdown-menu-content-available-height))] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden p-0">
        <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
          <div>
            <p className="font-semibold">Notifications</p>
            <p className="text-muted-foreground text-xs">{count ? `${count} unread` : "All caught up"}</p>
          </div>
          {count > 0 && (
            <Button variant="ghost" size="sm" className="text-primary h-7 px-2 text-xs" onClick={() => mark.mutate(undefined)} disabled={mark.isPending}>
              Mark all read
            </Button>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-1 pb-1">
          {inbox.isLoading ? (
            <div className="grid gap-3 p-3">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex gap-3">
                  <Skeleton className="size-8 rounded-full" />
                  <div className="grid flex-1 gap-1.5">
                    <Skeleton className="h-3.5 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : inbox.error ? (
            <div className="grid justify-items-center gap-2 px-6 py-10 text-center">
              <p className="text-sm">Notifications couldn&apos;t be loaded.</p>
              <Button variant="outline" size="sm" onClick={() => void inbox.refetch()}>
                Try again
              </Button>
            </div>
          ) : items.length === 0 ? (
            <div className="grid justify-items-center gap-2 px-6 py-12 text-center">
              <span className="bg-muted flex size-10 items-center justify-center rounded-full">
                <BellOff className="text-muted-foreground size-5" aria-hidden />
              </span>
              <p className="text-sm font-medium">No notifications yet</p>
              <p className="text-muted-foreground text-xs">Tasks, messages, meetings and deadlines that need you will show up here.</p>
            </div>
          ) : (
            <>
              {group("Today", today)}
              {group("Earlier", earlier)}
              {inbox.hasNextPage && (
                <div className="p-2">
                  <Button variant="ghost" size="sm" className="w-full text-xs" onClick={() => void inbox.fetchNextPage()} disabled={inbox.isFetchingNextPage}>
                    {inbox.isFetchingNextPage ? "Loading…" : "Load more"}
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
