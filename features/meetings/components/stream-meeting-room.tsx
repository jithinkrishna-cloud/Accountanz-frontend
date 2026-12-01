"use client";
import { StreamCall, StreamVideo, StreamVideoClient } from "@stream-io/video-react-sdk";
import "@stream-io/video-react-sdk/dist/css/styles.css";
import { useEffect, useState } from "react";
import { MeetingRoom } from "./meeting-room";

export function StreamMeetingRoom({ apiKey, token, callId, userId, userName, onLeave }: { apiKey: string; token: string; callId: string; userId: string; userName: string; onLeave: () => void }) {
  const [client, setClient] = useState<StreamVideoClient | null>(null);
  const [call, setCall] = useState<any>(null);
  useEffect(() => {
    const c = new StreamVideoClient({ apiKey, user: { id: userId, name: userName }, token });
    const callObj = c.call("default", callId);
    setClient(c); setCall(callObj);
    callObj.join({ create: false }).catch(() => callObj.join({ create: true }).catch(() => undefined));
    return () => { callObj.leave().catch(() => undefined); c.disconnectUser().catch(() => undefined); };
  }, [apiKey, token, callId, userId, userName]);
  if (!client || !call) return <div className="p-6 text-sm text-muted-foreground">Connecting to meeting...</div>;
  return <StreamVideo client={client}><StreamCall call={call}><MeetingRoom onLeave={onLeave} /></StreamCall></StreamVideo>;
}
