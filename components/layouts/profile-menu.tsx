"use client";

import { Bell, ChevronRight, LogOut, Mail, Monitor, Moon, Settings, ShieldCheck, Sun, Video } from "lucide-react";
import { toast } from "sonner";
import { alertPermission, askAlertPermission, enablePush, meetingAlertWorker, type AlertPermission } from "@/features/meetings/lib/browser-alerts";
import Link from "next/link";
import { useTheme } from "next-themes";
import { useState, useSyncExternalStore } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useLogout } from "@/features/auth/hooks/use-session";
import { MeetingLinkSetting } from "@/features/meetings/components/meeting-link-setting";
import { useMyMeetingLink } from "@/features/meetings/hooks/use-meetings";
import { ROLE_LABELS } from "@/lib/constants";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Portal, SessionUser } from "@/types/auth";

/** Where each portal keeps its settings; the accountant workspace has none. */
const SETTINGS_HREF: Partial<Record<Portal, string>> = { admin: "/admin/settings", app: "/app/settings" };

function Row({ icon: Icon, label, value }: { icon: typeof Mail; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 py-2.5">
      <Icon className="text-muted-foreground size-4 shrink-0" aria-hidden />
      <div className="min-w-0">
        <p className="text-muted-foreground text-xs">{label}</p>
        <p className="truncate text-sm">{value}</p>
      </div>
    </div>
  );
}

const THEME_OPTIONS = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const;

/** Top-bar avatar: opens the profile card under it (email, role, settings, sign out). */
export function ProfileMenu({ portal, user }: { portal: Portal; user: SessionUser }) {
  const [open, setOpen] = useState(false);
  const [meetingLinkOpen, setMeetingLinkOpen] = useState(false);
  const myLink = useMyMeetingLink();
  const logout = useLogout();
  const settingsHref = SETTINGS_HREF[portal];
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  // Browser notification permission for meeting alerts; only readable in the browser, hence `mounted`.
  const [askedState, setAskedState] = useState<AlertPermission | null>(null);
  const alertState = askedState ?? (mounted ? alertPermission() : "unsupported");
  const turnOnAlerts = async () => {
    const result = await askAlertPermission();
    setAskedState(result);
    if (result === "granted") {
      void meetingAlertWorker().then(() => enablePush()); // handles clicks; subscribes for alerts with no tab open
      toast.success("Meeting alerts are on");
    }
    else if (result === "denied") toast.error("Notifications are blocked. Allow them for this site in your browser settings.");
  };

  return (
    <>
    <Dialog open={meetingLinkOpen} onOpenChange={setMeetingLinkOpen}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Default meeting link</DialogTitle>
          <DialogDescription>Used for every meeting you request or schedule.</DialogDescription>
        </DialogHeader>
        {meetingLinkOpen && <MeetingLinkSetting onSaved={() => setMeetingLinkOpen(false)} />}
      </DialogContent>
    </Dialog>
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger className="focus-visible:ring-ring/50 rounded-full outline-none focus-visible:ring-[3px]" aria-label="Open your profile">
        <Avatar className="size-8">
          <AvatarFallback className="bg-primary text-primary-foreground text-xs">{initials(user.fullName)}</AvatarFallback>
        </Avatar>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={10} className="grid w-80 gap-4 p-5">
        <div className="flex flex-col items-center gap-2 text-center">
          <Avatar className="size-14">
            <AvatarFallback className="bg-primary text-primary-foreground text-base">{initials(user.fullName)}</AvatarFallback>
          </Avatar>
          <p className="font-semibold">{user.fullName}</p>
        </div>

        <div className="divide-y rounded-lg border px-4">
          <Row icon={Mail} label="Email" value={user.email} />
          <Row icon={ShieldCheck} label="Role" value={ROLE_LABELS[user.role]} />
        </div>

        <div className="grid gap-2">
          <p className="text-muted-foreground text-xs font-medium">Theme</p>
          <div className="grid grid-cols-3 gap-1 rounded-lg border p-1">
            {THEME_OPTIONS.map(({ value, label, icon: Icon }) => {
              const active = mounted && theme === value;
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setTheme(value)}
                  className={cn(
                    "flex items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors",
                    active ? "bg-accent text-accent-foreground" : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                  )}
                  aria-pressed={active}
                >
                  <Icon className="size-3.5" aria-hidden />
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="-mx-2 grid gap-0.5 border-t pt-2">
          <button
            type="button"
            onClick={() => { setOpen(false); setMeetingLinkOpen(true); }}
            className="hover:bg-accent focus-visible:bg-accent flex items-center gap-3 rounded-md px-3 py-2 text-left text-sm outline-none transition-colors"
          >
            <Video className="text-muted-foreground size-4" aria-hidden />
            <span className="min-w-0 flex-1">
              Meeting link
              <span className="text-muted-foreground block truncate text-xs">{myLink.data ?? "Accountanz video"}</span>
            </span>
            <ChevronRight className="text-muted-foreground size-4" aria-hidden />
          </button>
          {mounted && alertState !== "unsupported" && (
            <button
              type="button"
              onClick={() => void turnOnAlerts()}
              disabled={alertState !== "default"}
              className="hover:bg-accent focus-visible:bg-accent flex items-center gap-3 rounded-md px-3 py-2 text-left text-sm outline-none transition-colors disabled:hover:bg-transparent"
            >
              <Bell className="text-muted-foreground size-4" aria-hidden />
              <span className="min-w-0 flex-1">
                Meeting alerts
                <span className="text-muted-foreground block text-xs">
                  {alertState === "granted" ? "On: a pop-up 10 minutes before your meetings" : alertState === "denied" ? "Blocked. Allow notifications for this site in your browser" : "Get a pop-up before your meetings"}
                </span>
              </span>
              {alertState === "default" && <span className="text-primary text-xs font-medium">Turn on</span>}
            </button>
          )}
          {settingsHref && (
            <Link
              href={settingsHref}
              onClick={() => setOpen(false)}
              className="hover:bg-accent focus-visible:bg-accent flex items-center gap-3 rounded-md px-3 py-2 text-sm outline-none transition-colors"
            >
              <Settings className="text-muted-foreground size-4" aria-hidden />
              <span className="flex-1">Settings</span>
              <ChevronRight className="text-muted-foreground size-4" aria-hidden />
            </Link>
          )}
          <button
            type="button"
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
            className="text-destructive hover:bg-destructive/10 focus-visible:bg-destructive/10 flex items-center gap-3 rounded-md px-3 py-2 text-left text-sm outline-none transition-colors disabled:opacity-50"
          >
            <LogOut className="size-4" aria-hidden />
            {logout.isPending ? "Signing out…" : "Sign out"}
          </button>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
    </>
  );
}
