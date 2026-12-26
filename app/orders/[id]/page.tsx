import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { OrderTrackingClient } from "@/components/OrderTrackingClient";
import { getDb } from "@/db/client";
import { requireOnboardedUser } from "@/lib/server-guards";
import { getDeliveryRouteInfo } from "@/services/catalogue";
import { trackOrder } from "@/services/orders";

export const dynamic = "force-dynamic";

export default async function OrderTrackingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { user, profile } = await requireOnboardedUser(`/orders/${id}`);
  const db = getDb();

  let order;
  try {
    order = await trackOrder(db, user.id, id);
  } catch {
    notFound();
  }

  // Approximate prepMinutes from stored total ETA minus travel & handover once loaded
  const routeInfo = await getDeliveryRouteInfo(
    db,
    user.id,
    order.restaurant_id,
    Math.max(10, order.eta_minutes - 15),
  );
  // Align displayed ETA total strictly with the order's stored eta_minutes
  const normalizedRouteInfo = routeInfo
    ? {
        ...routeInfo,
        prepMinutes: Math.max(
          5,
          order.eta_minutes - routeInfo.travelMinutes - routeInfo.handoverMinutes,
        ),
        etaMinutes: order.eta_minutes,
      }
    : null;

  return (
    <AppShell cityLabel={profile.city ?? "City"} userName={user.name}>
      <OrderTrackingClient
        initialOrder={order}
        routeInfo={normalizedRouteInfo}
      />
    </AppShell>
  );
}
