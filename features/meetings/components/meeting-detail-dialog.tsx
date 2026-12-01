"use client";

import { CalendarClock, Clock, ExternalLink, Link2, User, Users, Video } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatLocalDateTime, formatMeetingTime, parseUtc } from "@/lib/format";

export type MeetingDetail = {
  id: number;
  title: string;
  starts_at: string;
  ends_at: string;
  meeting_link?: string | null;
  organiser?: string | null;
  attendees?: string | null;
  client_name?: string | null;
  recording_status?: string | null;
};

export function MeetingDetailDialog({
  meeting,
  open,
  onOpenChange,
  joinHref,
}: {
  meeting: MeetingDetail | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  joinHref?: string | null;
}) {
  if (!meeting) return null;
  const now = Date.now();
  const start = parseUtc(meeting.starts_at).getTime();
  const end = parseUtc(meeting.ends_at).getTime();
  const upcoming = now < start;
  const live = now >= start && now <= end;
  const status = live ? { status: "in_progress", label: "Live" } : upcoming ? { status: "scheduled", label: "Upcoming" } : { status: "closed", label: "Past" };
  const href = joinHref ?? meeting.meeting_link ?? undefined;
  const external = !!href && /^https?:/i.test(href);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="pr-8">{meeting.title}</DialogTitle>
          <DialogDescription>
            {meeting.client_name ? `Meeting for ${meeting.client_name}` : "Meeting details"}
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 text-sm">
          <div className="flex items-start gap-3 rounded-lg border p-3">
            <CalendarClock className="text-muted-foreground mt-0.5 size-4" />
            <div>
              <p className="font-medium">When</p>
              <p className="text-muted-foreground">{formatMeetingTime(meeting.starts_at, meeting.ends_at)}</p>
              <p className="text-muted-foreground text-xs">Your local time</p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex items-start gap-3 rounded-lg border p-3">
              <User className="text-muted-foreground mt-0.5 size-4" />
              <div>
                <p className="font-medium">Host</p>
                <p className="text-muted-foreground">{meeting.organiser || "-"}</p>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-lg border p-3">
              <Clock className="text-muted-foreground mt-0.5 size-4" />
              <div>
                <p className="font-medium">Status</p>
                <div className="mt-1"><StatusBadge status={status.status} label={status.label} /></div>
              </div>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-lg border p-3">
            <Users className="text-muted-foreground mt-0.5 size-4" />
            <div className="min-w-0">
              <p className="font-medium">Attendees</p>
              <p className="text-muted-foreground break-words">{meeting.attendees || "-"}</p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-lg border p-3">
            <Link2 className="text-muted-foreground mt-0.5 size-4" />
            <div className="min-w-0">
              <p className="font-medium">Meeting link</p>
              {meeting.meeting_link ? (
                <a href={meeting.meeting_link} target="_blank" rel="noopener noreferrer" className="text-primary break-all text-xs underline-offset-4 hover:underline">
                  {meeting.meeting_link}
                </a>
              ) : (
                <p className="text-muted-foreground">In-app video room</p>
              )}
            </div>
          </div>
        </div>

        {href && (
          <div className="flex justify-end gap-2">
            <Button asChild variant={upcoming || live ? "default" : "outline"}>
              <a href={href} target={external ? "_blank" : undefined} rel={external ? "noopener noreferrer" : undefined}>
                {external ? <ExternalLink className="size-4" /> : <Video className="size-4" />}
                {upcoming || live ? "Join meeting" : "Open meeting"}
              </a>
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
