"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { useSession } from "@/features/auth/hooks/use-session";
import type { StaffPortal } from "@/types/auth";
import { useJoinMeeting } from "../hooks/use-meetings";
import { StreamMeetingRoom } from "./stream-meeting-room";

export function MeetingJoinPage({ portal, meetingId }: { portal: StaffPortal | "app"; meetingId: number }) {
  const router = useRouter();
  const me = useSession().data;
  const join = useJoinMeeting(portal);
  const [session, setSession] = useState<{ callId: string; token: string; apiKey: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onJoin = async () => {
    setError(null);
    try { setSession(await join.mutateAsync(meetingId)); } catch (e: any) { setError(e?.message ?? "Unable to join meeting"); }
  };

  if (session && me) {
    return <StreamMeetingRoom apiKey={session.apiKey} token={session.token} callId={session.callId} userId={String(me.id)} userName={me.fullName ?? me.email ?? "User"} onLeave={() => router.push(`/${portal}/meetings`)} />;
  }
  return (
    <div className="mx-auto max-w-xl space-y-4 rounded-xl border bg-card p-6">
      <h1 className="text-xl font-semibold">Join meeting</h1>
      <p className="text-sm text-muted-foreground">Join the in-app video meeting. Your camera and microphone will be requested by the browser.</p>
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Button onClick={onJoin} disabled={join.isPending}>{join.isPending ? "Joining..." : "Join meeting"}</Button>
    </div>
  );
}
