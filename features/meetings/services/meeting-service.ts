import { api } from "@/lib/api-client";
import type { StaffPortal } from "@/types/auth";
import type { Meeting } from "../types/meeting.types";

export const meetingService = {
  join: (portal: StaffPortal | "app", id: number) =>
    api<{ callId: string; token: string; apiKey: string; meeting: Meeting }>(`/${portal}/meetings/${id}/join`, { method: "POST" }),
  resolveJoinToken: (token: string) => api<{ meetingId: number; callId: string }>(`/app/meetings/video/join-token/${token}`),
  syncRecording: (portal: StaffPortal | "app", id: number) => api<Meeting>(`/${portal}/meetings/${id}/recording/sync`, { method: "POST" }),
  /** The signed-in user's default meeting link (any portal); null = Accountanz video. */
  myLink: () => api<{ default_meeting_link: string | null }>("/me/meeting-link"),
  saveMyLink: (link: string | null) => api<{ default_meeting_link: string | null }>("/me/meeting-link", { method: "PUT", body: { default_meeting_link: link } }),
};
