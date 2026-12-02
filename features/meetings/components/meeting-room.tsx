"use client";
import {
  CancelCallButton,
  DefaultParticipantViewUI,
  OwnCapability,
  PaginatedGridLayout,
  ReactionsButton,
  Restricted,
  ScreenShareButton,
  SpeakerLayout,
  SpeakingWhileMutedNotification,
  StreamTheme,
  ToggleAudioPublishingButton,
  ToggleVideoPublishingButton,
  useCallStateHooks,
  useParticipantViewContext,
} from "@stream-io/video-react-sdk";

/**
 * Stream's CallControls, minus the record button: every Accountanz video call is recorded automatically
 * (Stream "auto-on"), and only the system starts and stops it, never someone in the call.
 */
function MeetingControls({ onLeave }: { onLeave: () => void }) {
  return (
    <div className="str-video__call-controls">
      <Restricted requiredGrants={[OwnCapability.SEND_AUDIO]}>
        <SpeakingWhileMutedNotification>
          <ToggleAudioPublishingButton />
        </SpeakingWhileMutedNotification>
      </Restricted>
      <Restricted requiredGrants={[OwnCapability.SEND_VIDEO]}>
        <ToggleVideoPublishingButton />
      </Restricted>
      <Restricted requiredGrants={[OwnCapability.CREATE_REACTION]}>
        <ReactionsButton />
      </Restricted>
      <Restricted requiredGrants={[OwnCapability.SCREENSHARE]}>
        <ScreenShareButton />
      </Restricted>
      <CancelCallButton onLeave={onLeave} />
    </div>
  );
}

/**
 * Tile overlay: Stream's default (name, mic/camera state, "⋯" menu). The menu's items already follow the person's
 * call role (staff = host: mute, kick, block, pin for everyone…; clients = member: pin, fullscreen). Your own tile
 * gets no menu, so nobody is offered Kick or Block on themselves.
 */
function TileUI() {
  const { participant } = useParticipantViewContext();
  return <DefaultParticipantViewUI showMenuButton={!participant.isLocalParticipant} />;
}

/**
 * The call screen. Stream's styles only apply inside <StreamTheme> (it adds the `str-video` class that defines its
 * colours and icons); without it the tiles render black and the controls show as a blank square. Stream's theme is
 * dark, so the room looks the same in the app's light and dark themes.
 */
export function MeetingRoom({ onLeave }: { onLeave: () => void }) {
  const { useParticipants, useIsCallRecordingInProgress } = useCallStateHooks();
  const participants = useParticipants();
  const recording = useIsCallRecordingInProgress();
  const layout =
    participants.length > 2 ? (
      <PaginatedGridLayout ParticipantViewUI={TileUI} />
    ) : (
      <SpeakerLayout participantsBarPosition="right" ParticipantViewUISpotlight={TileUI} ParticipantViewUIBar={TileUI} />
    );
  return (
    <StreamTheme className="az-meeting-room flex h-[calc(100dvh-8rem)] min-h-120 flex-col overflow-hidden rounded-xl border border-white/10 bg-zinc-950 text-zinc-100">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2 text-sm">
        <span className="font-medium">Accountanz video</span>
        <div className="flex items-center gap-3">
          {recording && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/15 px-2.5 py-0.5 text-xs font-medium text-red-300" title="This meeting is recorded automatically">
              <span className="size-2 animate-pulse rounded-full bg-red-500" aria-hidden /> Recording
            </span>
          )}
          <span className="text-zinc-400">{participants.length} in call</span>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden p-2">{layout}</div>
      <div className="flex items-center justify-center border-t border-white/10 bg-zinc-900/60 p-3">
        <MeetingControls onLeave={onLeave} />
      </div>
    </StreamTheme>
  );
}
