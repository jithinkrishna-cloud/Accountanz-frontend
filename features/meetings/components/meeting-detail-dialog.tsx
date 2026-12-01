"use client";

import { CalendarClock, Clock, ExternalLink, Link2, User, Users, Video } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/shared/status-badge";
import { formatMeetingTime, parseUtc } from "@/lib/format";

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

function DetailRow({ icon: Icon, label, children }: { icon: any; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3 rounded-xl border bg-muted/10 px-4 py-3.5">
      <div className="bg-background text-muted-foreground mt-0.5 grid size-8 shrink-0 place-items-center rounded-md border">
        <Icon className="size-4" />
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-muted-foreground text-[11px] font-medium uppercase tracking-wide">{label}</p>
        <div className="text-sm leading-6">{children}</div>
      </div>
    </div>
  );
}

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
  const attendeeList = (meeting.attendees || "").split(",").map((s) => s.trim()).filter(Boolean);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-xl">
        <DialogHeader className="border-b px-6 py-5 pr-14">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1.5">
              <DialogTitle className="text-xl leading-tight">{meeting.title}</DialogTitle>
              <DialogDescription className="text-sm">
                {meeting.client_name ? `Meeting for ${meeting.client_name}` : "Meeting details"}
              </DialogDescription>
            </div>
            <StatusBadge status={status.status} label={status.label} className="shrink-0" />
          </div>
        </DialogHeader>

        <div className="grid gap-3 px-6 py-5">
          <DetailRow icon={CalendarClock} label="When">
            <p className="font-medium">{formatMeetingTime(meeting.starts_at, meeting.ends_at)}</p>
            <p className="text-muted-foreground text-xs">Shown in your local time</p>
          </DetailRow>

          <div className="grid gap-3 sm:grid-cols-2">
            <DetailRow icon={User} label="Host">
              <p className="font-medium">{meeting.organiser || "-"}</p>
            </DetailRow>
            <DetailRow icon={Clock} label="Duration">
              <p className="font-medium">{Math.max(0, Math.round((end - start) / 60000))} min</p>
            </DetailRow>
          </div>

          <DetailRow icon={Users} label={`Attendees${attendeeList.length ? ` (${attendeeList.length})` : ""}`}>
            {attendeeList.length ? (
              <div className="flex flex-wrap gap-2 pt-1.5">
                {attendeeList.map((a) => {
                  const initial = (a.trim()[0] || "?").toUpperCase();
                  return (
                    <span key={a} title={a} className="inline-flex max-w-full items-center gap-2 rounded-md border bg-background px-2 py-1.5 text-xs">
                      <span className="bg-muted text-foreground/80 grid size-6 shrink-0 place-items-center rounded-full text-[10px] font-semibold">{initial}</span>
                      <span className="max-w-[240px] truncate leading-none">{a}</span>
                    </span>
                  );
                })}
              </div>
            ) : (
              <p className="text-muted-foreground">-</p>
            )}
          </DetailRow>

          <DetailRow icon={Link2} label="Meeting link">
            {meeting.meeting_link ? (
              <a href={meeting.meeting_link} target="_blank" rel="noopener noreferrer" className="text-primary block break-all text-sm underline-offset-4 hover:underline">
                {meeting.meeting_link}
              </a>
            ) : (
              <p className="text-muted-foreground">In-app video room</p>
            )}
          </DetailRow>
        </div>

        {href && (
          <div className="flex justify-end border-t bg-muted/10 px-6 py-4">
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
