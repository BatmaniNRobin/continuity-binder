import { RecoveryClient } from "@/components/recovery-client";

export default async function RecoverPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RecoveryClient binderId={id} />;
}
