"use client";

import { useQueryClient } from "@tanstack/react-query";
import { PlayCircle, RefreshCw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { Meeting } from "@/features/communication/types/communication.types";
import { applyApiError } from "@/lib/form-errors";
import { parseUtc } from "@/lib/format";
import type { StaffPortal } from "@/types/auth";
import { useSyncMeetingRecording } from "../hooks/use-meetings";

/** Recordings are kept this long after they end; after that the link is treated as gone. */
export const RECORDING_KEEP_DAYS = 7;
const DAY = 24 * 60 * 60_000;

/** When the recording stops being available (7 days after it ended; the meeting's end when that's unknown). */
export const recordingExpiry = (m: Pick<Meeting, "recording_ended_at" | "ends_at">) =>
  new Date(parseUtc(m.recording_ended_at ?? m.ends_at).getTime() + RECORDING_KEEP_DAYS * DAY);

function daysLeft(expires: Date, now: number) {
  const days = Math.ceil((expires.getTime() - now) / DAY);
  return days <= 1 ? "Expires today" : `${days} days left`;
}

/**
 * The recording of an Accountanz video meeting: watch it (for 7 days), or Sync to pull the latest from Stream.
 * Sync also renews the download link, which Stream signs for a limited time.
 */
export function MeetingRecordingCell({ portal, meeting }: { portal: StaffPortal; meeting: Meeting }) {
  const qc = useQueryClient();
  const sync = useSyncMeetingRecording(portal);
  const [now] = useState(() => Date.now());
  if (!meeting.has_video_room) return <span className="text-muted-foreground text-xs" title="Only Accountanz video meetings are recorded">{meeting.meeting_link ? "Outside link" : "—"}</span>;

  const expires = recordingExpiry(meeting);
  const expired = expires.getTime() <= now;
  const status = meeting.recording_status ?? "not_started";

  const run = async () => {
    try {
      const r = await sync.mutateAsync(meeting.id);
      await qc.invalidateQueries({ queryKey: [portal, "communication"] });
      if ((r as { recording_status?: string }).recording_status === "ready") toast.success(`Recording for ${meeting.title} is ready`);
      else toast.info("No recording yet. Stream may still be processing it; try again in a few minutes.");
    } catch (err) {
      applyApiError(err);
    }
  };

  const syncButton = !expired && (
    <Button variant="ghost" size="icon" className="size-8" disabled={sync.isPending} onClick={() => void run()} aria-label={`Sync recording for ${meeting.title}`} title="Sync recording from Stream">
      <RefreshCw className={sync.isPending ? "size-4 animate-spin" : "size-4"} />
    </Button>
  );

  if (status === "ready" && meeting.recording_url && !expired) {
    return (
      <div className="flex items-center gap-1">
        <Button variant="outline" size="sm" asChild>
          <a href={meeting.recording_url} target="_blank" rel="noopener noreferrer"><PlayCircle className="size-4" /> Watch</a>
        </Button>
        <span className="text-muted-foreground text-xs whitespace-nowrap" title={`Available until ${expires.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}`}>{daysLeft(expires, now)}</span>
        {syncButton}
      </div>
    );
  }

  // "deleted": the retention job removed it from Stream after 7 days.
  if (status === "deleted") return <span className="text-muted-foreground text-xs" title={`Recordings are deleted ${RECORDING_KEEP_DAYS} days after the meeting`}>Deleted after {RECORDING_KEEP_DAYS} days</span>;
  const label = expired
    ? status === "ready" ? "Expired" : "No recording"
    : { recording: "Recording…", processing: "Processing…", failed: "Failed" }[status] ?? "No recording";
  return (
    <div className="flex items-center gap-1">
      <span className={status === "failed" ? "text-destructive text-xs" : "text-muted-foreground text-xs"}>{label}</span>
      {syncButton}
    </div>
  );
}
