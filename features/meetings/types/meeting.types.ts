export interface Meeting {
  id: number;
  client_id: number;
  client_name: string;
  title: string;
  starts_at: string;
  ends_at: string;
  meeting_link: string | null;
  stream_call_id?: string | null;
  join_token?: string | null;
  recording_status?: string | null;
  recording_url?: string | null;
  organiser_id: number | null;
  organiser: string | null;
  attendees: string | null;
}
