import { JoinMeetingTokenPage } from "@/features/meetings/components/join-meeting-token-page";
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <JoinMeetingTokenPage token={token} />;
}
