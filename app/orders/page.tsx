import { AppShell } from "@/components/AppShell";
import { OrdersClient } from "@/components/OrdersClient";
import { getDb } from "@/db/client";
import { requireOnboardedUser } from "@/lib/server-guards";
import { listOrders } from "@/services/orders";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const { user, profile } = await requireOnboardedUser("/orders");
  const initialOrders = await listOrders(getDb(), user.id);
  return (
    <AppShell cityLabel={profile.city ?? "City"} userName={user.name}>
      <OrdersClient initialOrders={initialOrders} />
    </AppShell>
  );
}
