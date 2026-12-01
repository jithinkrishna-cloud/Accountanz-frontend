"use client";
import { CallControls, PaginatedGridLayout, SpeakerLayout, useCallStateHooks } from "@stream-io/video-react-sdk";
import { Button } from "@/components/ui/button";

export function MeetingRoom({ onLeave }: { onLeave: () => void }) {
  const { useParticipants } = useCallStateHooks();
  const participants = useParticipants();
  const Layout = participants.length > 2 ? PaginatedGridLayout : SpeakerLayout;
  return (
    <div className="flex h-[calc(100vh-6rem)] min-h-[560px] flex-col overflow-hidden rounded-xl border bg-black">
      <div className="flex-1 overflow-hidden"><Layout /></div>
      <div className="flex items-center justify-center gap-3 border-t border-white/10 bg-zinc-950 p-3">
        <CallControls onLeave={onLeave} />
        <Button variant="outline" onClick={onLeave}>Leave</Button>
      </div>
    </div>
  );
}
