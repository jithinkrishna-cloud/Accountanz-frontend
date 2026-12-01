"use client";
import { useMutation, useQuery } from "@tanstack/react-query";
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
