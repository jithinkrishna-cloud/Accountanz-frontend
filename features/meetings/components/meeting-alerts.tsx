"use client";

import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import { api } from "@/lib/api-client";
import { parseUtc } from "@/lib/format";
import type { Portal } from "@/types/auth";
import { claimAlert, showBrowserAlert } from "../lib/browser-alerts";
import { joinTarget } from "../lib/meeting-link";

type SoonMeeting = { id: number; title: string; starts_at: string; ends_at: string; meeting_link: string | null; client_name: string };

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
    refetchInterval: 60_000,
    refetchIntervalInBackground: true,
    staleTime: 30_000,
  });
  const pathRef = useRef(pathname);
  useEffect(() => { pathRef.current = pathname; }, [pathname]);

  useEffect(() => {
    const items = soon.data?.items ?? [];
    if (!items.length) return;
    const check = () => {
      const now = Date.now();
      for (const m of items) {
        const start = parseUtc(m.starts_at).getTime();
        const end = parseUtc(m.ends_at).getTime();
        if (now < start - ALERT_BEFORE_MIN * 60_000 || now > end) continue;
        const roomHref = `/${portal}/meetings/${m.id}/room`;
        if (pathRef.current.startsWith(roomHref)) continue; // already in the call
        if (!claimAlert(`${m.id}@${m.starts_at}`)) continue;

        const target = joinTarget(m.meeting_link, roomHref);
        const join = () => (target.external ? window.open(target.href, "_blank", "noopener,noreferrer") : router.push(target.href));
        const when = timeText(start, now);
        toast(`${m.title} ${when}`, {
          id: `meeting-${m.id}`,
          description: `Meeting with ${m.client_name}`,
          duration: 5 * 60_000,
          action: { label: "Join", onClick: join },
        });
        showBrowserAlert(`${m.title} ${when}`, `Meeting with ${m.client_name}. Click to join.`, `meeting-${m.id}`, join);
      }
    };
    check();
    const t = setInterval(check, 30_000);
    return () => clearInterval(t);
  }, [soon.data, portal, router]);

  return null;
}
