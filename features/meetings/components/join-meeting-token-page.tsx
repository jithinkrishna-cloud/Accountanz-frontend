"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/features/auth/hooks/use-session";
import { useResolveJoinToken } from "@/features/meetings/hooks/use-meetings";

/**
 * The invitation link `/join/<token>`. Signed out → login, then back here. Signed in → the meeting's room page in this
 * person's own portal (client, team or admin), where they press Join.
 */
export function JoinMeetingTokenPage({ token }: { token: string }) {
  const router = useRouter();
  const session = useSession();
  const signedIn = Boolean(session.data);
  const q = useResolveJoinToken(signedIn ? token : null);

  useEffect(() => {
    if (!session.isPending && session.data === null) router.replace(`/login?next=${encodeURIComponent(`/join/${token}`)}`);
  }, [session.isPending, session.data, token, router]);

  useEffect(() => {
    if (q.data) router.replace(`/${q.data.portal}/meetings/${q.data.meetingId}/room`);
  }, [q.data, router]);

  if (q.error) {
    return (
      <div className="mx-auto max-w-md p-6 text-sm">
        <p className="font-medium text-destructive">This meeting link is invalid or you aren&apos;t invited to it.</p>
        <p className="mt-1 text-muted-foreground">Check you&apos;re signed in with the account the invitation was sent to, or ask your accountant for a new link.</p>
      </div>
    );
  }
  return <div className="p-6 text-sm text-muted-foreground">Opening meeting...</div>;
}
