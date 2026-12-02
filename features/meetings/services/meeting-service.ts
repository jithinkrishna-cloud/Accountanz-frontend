import { api } from "@/lib/api-client";
import type { StaffPortal } from "@/types/auth";
import type { Meeting } from "../types/meeting.types";

export const meetingService = {
  join: (portal: StaffPortal | "app", id: number) =>
    api<{ callId: string; token: string; apiKey: string; meeting: Meeting }>(`/${portal}/meetings/${id}/join`, { method: "POST" }),
  /** The invitation link: which meeting, and which portal's room page opens it for the signed-in user. */
  resolveJoinToken: (token: string) => api<{ meetingId: number; portal: "admin" | "team" | "app" }>(`/me/meetings/join-token/${token}`),
  syncRecording: (portal: StaffPortal | "app", id: number) => api<Meeting>(`/${portal}/meetings/${id}/recording/sync`, { method: "POST" }),
  /** The signed-in user's default meeting link (any portal); null = Accountanz video. */
  myLink: () => api<{ default_meeting_link: string | null }>("/me/meeting-link"),
  saveMyLink: (link: string | null) => api<{ default_meeting_link: string | null }>("/me/meeting-link", { method: "PUT", body: { default_meeting_link: link } }),
};
