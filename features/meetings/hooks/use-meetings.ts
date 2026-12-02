"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { StaffPortal } from "@/types/auth";
import { meetingService } from "../services/meeting-service";

export function useJoinMeeting(portal: StaffPortal | "app") {
  return useMutation({ mutationFn: (id: number) => meetingService.join(portal, id) });
}
export function useResolveJoinToken(token: string | null) {
  return useQuery({ queryKey: ["meeting-join", token], queryFn: () => meetingService.resolveJoinToken(token!), enabled: !!token });
}
export function useSyncMeetingRecording(portal: StaffPortal | "app") {
  return useMutation({ mutationFn: (id: number) => meetingService.syncRecording(portal, id) });
}

const MY_LINK_KEY = ["my-meeting-link"];

/** The signed-in user's default meeting link: `data` is the link, or null for Accountanz video. */
export function useMyMeetingLink() {
  return useQuery({ queryKey: MY_LINK_KEY, queryFn: async () => (await meetingService.myLink()).default_meeting_link, staleTime: 5 * 60_000 });
}
export function useSaveMyMeetingLink() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (link: string | null) => meetingService.saveMyLink(link),
    onSuccess: (r) => qc.setQueryData(MY_LINK_KEY, r.default_meeting_link),
  });
}
