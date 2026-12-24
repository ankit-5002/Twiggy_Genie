import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { OrderTrackingClient } from "@/components/OrderTrackingClient";
import { getDb } from "@/db/client";
import { requireOnboardedUser } from "@/lib/server-guards";
import { trackOrder } from "@/services/orders";

export const dynamic = "force-dynamic";

export default async function OrderTrackingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { user, profile } = await requireOnboardedUser(`/orders/${id}`);

  let order;
  try {
    order = await trackOrder(getDb(), user.id, id);
  } catch {
    notFound();
  }

  return (
    <AppShell cityLabel={profile.city ?? "City"} userName={user.name}>
      <OrderTrackingClient initialOrder={order} />
    </AppShell>
  );
}
