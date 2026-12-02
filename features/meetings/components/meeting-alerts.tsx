"use client";

import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import { parseUtc } from "@/lib/format";
import type { Portal } from "@/types/auth";
import { alertPermission, claimAlert, enablePush, showBrowserAlert } from "../lib/browser-alerts";
import { joinTarget } from "../lib/meeting-link";

type SoonMeeting = {
  id: number; title: string; starts_at: string; ends_at: string; meeting_link: string | null; client_name: string;
  /** Set while the video call is live (from Stream's "session started" webhook). */
  live_started_at: string | null; live_by_name: string | null; live_by_me: 0 | 1;
};

/** Alert this many minutes before the start (and for a meeting already under way that wasn't announced yet). */
const ALERT_BEFORE_MIN = 10;

const timeText = (startMs: number, now: number) => {
  const min = Math.round((startMs - now) / 60_000);
  if (min > 1) return `starts in ${min} minutes`;
  if (min >= -1) return "is starting now";
  return `started ${-min} minutes ago`;
};

/**
 * "Meeting starting" alerts for the signed-in user, in every portal: an in-app toast with Join, plus a browser
 * notification when allowed (profile menu → Meeting alerts). Checks every minute while a tab is open.
 */
export function MeetingAlerts({ portal }: { portal: Portal }) {
  const router = useRouter();
  const pathname = usePathname();
  const soon = useQuery({
    queryKey: ["my-meetings-soon"],
    queryFn: () => api<{ items: SoonMeeting[] }>("/me/meetings/soon"),
    refetchInterval: 30_000, // "is live now" should arrive soon after someone joins
    refetchIntervalInBackground: true,
    staleTime: 30_000,
  });
  const pathRef = useRef(pathname);
  useEffect(() => { pathRef.current = pathname; }, [pathname]);

  // Notification clicks: the service worker focuses this tab and asks it to open the meeting.
  useEffect(() => {
    if (alertPermission() === "granted") void enablePush(); // registers the worker, then (re)subscribes for Web Push
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    const onMessage = (e: MessageEvent) => {
      const d = e.data as { type?: string; url?: string } | null;
      if (d?.type === "meeting-alert-open" && typeof d.url === "string" && d.url.startsWith("/") && !d.url.startsWith("//")) router.push(d.url);
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [router]);

  useEffect(() => {
    const items = soon.data?.items ?? [];
    if (!items.length) return;
    const check = () => {
      const now = Date.now();
      for (const m of items) {
        const roomHref = `/${portal}/meetings/${m.id}/room`;
        if (pathRef.current.startsWith(roomHref)) continue; // already in the call
        const target = joinTarget(m.meeting_link, roomHref);
        const join = () => (target.external ? window.open(target.href, "_blank", "noopener,noreferrer") : router.push(target.href));
        const alert = (title: string, description: string) => {
          toast(title, { id: `meeting-${m.id}`, description, duration: 5 * 60_000, action: { label: "Join", onClick: join } });
          void showBrowserAlert(title, `${description}. Click Join meeting.`, `meeting-${m.id}`, target.href);
        };

        // The call is live (someone joined): tell everyone else, once per session. Whoever started it isn't told.
        if (m.live_started_at) {
          if (m.live_by_me) continue;
          if (claimAlert(`live:${m.id}@${m.live_started_at}`)) {
            alert(`${m.title} is live now`, `${m.live_by_name ?? "Someone"} joined · Meeting with ${m.client_name}`);
          }
          continue;
        }

        // Not live yet: the reminder 10 minutes before the start.
        const start = parseUtc(m.starts_at).getTime();
        const end = parseUtc(m.ends_at).getTime();
        if (now < start - ALERT_BEFORE_MIN * 60_000 || now > end) continue;
        if (!claimAlert(`${m.id}@${m.starts_at}`)) continue;
        alert(`${m.title} ${timeText(start, now)}`, `Meeting with ${m.client_name}`);
      }
    };
    check();
    const t = setInterval(check, 30_000);
    return () => clearInterval(t);
  }, [soon.data, portal, router]);

  return null;
}
