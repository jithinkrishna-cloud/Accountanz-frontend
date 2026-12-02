"use client";
import { CallControls, PaginatedGridLayout, SpeakerLayout, StreamTheme, useCallStateHooks } from "@stream-io/video-react-sdk";

/**
 * The call screen. Stream's styles only apply inside <StreamTheme> (it adds the `str-video` class that defines its
 * colours and icons); without it the tiles render black and the controls show as a blank square. Stream's theme is
 * dark, so the room looks the same in the app's light and dark themes.
 */
export function MeetingRoom({ onLeave }: { onLeave: () => void }) {
  const { useParticipants } = useCallStateHooks();
  const participants = useParticipants();
  const layout = participants.length > 2 ? <PaginatedGridLayout /> : <SpeakerLayout participantsBarPosition="right" />;
  return (
    <StreamTheme className="az-meeting-room flex h-[calc(100dvh-8rem)] min-h-120 flex-col overflow-hidden rounded-xl border border-white/10 bg-zinc-950 text-zinc-100">
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-sm">
        <span className="font-medium">Accountanz video</span>
        <span className="text-zinc-400">{participants.length} in call</span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden p-2">{layout}</div>
      <div className="flex items-center justify-center border-t border-white/10 bg-zinc-900/60 p-3">
        <CallControls onLeave={onLeave} />
      </div>
    </StreamTheme>
  );
}
