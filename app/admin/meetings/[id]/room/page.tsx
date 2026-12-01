import { MeetingJoinPage } from "@/features/meetings/components/meeting-join-page";
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MeetingJoinPage portal="admin" meetingId={Number(id)} />;
}
