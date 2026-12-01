"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useResolveJoinToken } from "@/features/meetings/hooks/use-meetings";

export function JoinMeetingTokenPage({ token }: { token: string }) {
  const router = useRouter();
  const q = useResolveJoinToken(token);
  useEffect(() => { if (q.data?.meetingId) router.replace(`/app/meetings/${q.data.meetingId}/room`); }, [q.data, router]);
  if (q.error) return <div className="p-6 text-sm text-destructive">This meeting link is invalid or unavailable.</div>;
  return <div className="p-6 text-sm text-muted-foreground">Opening meeting...</div>;
}
