import { CheckinClient } from "@/components/checkin-client";

export default async function CheckinPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CheckinClient binderId={id} />;
}
