import { OwnerDashboard } from "@/components/owner-dashboard";

export default async function BinderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <OwnerDashboard binderId={id} />;
}
