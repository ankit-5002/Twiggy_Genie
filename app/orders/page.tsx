import { AppShell } from "@/components/AppShell";
import { OrdersClient } from "@/components/OrdersClient";
import { requireOnboardedUser } from "@/lib/server-guards";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const { user, profile } = await requireOnboardedUser("/orders");
  return (
    <AppShell cityLabel={profile.city ?? "City"} userName={user.name}>
      <OrdersClient />
    </AppShell>
  );
}
