import { AppShell } from "@/components/AppShell";
import { CheckoutClient } from "@/components/CheckoutClient";
import { getDb } from "@/db/client";
import { requireOnboardedUser } from "@/lib/server-guards";
import { viewCart } from "@/services/cart";
import { getDeliveryRouteInfo } from "@/services/catalogue";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const { user, profile } = await requireOnboardedUser("/checkout");
  const db = getDb();
  const cart = await viewCart(db, user.id).catch(() => null);
  const maxPrep =
    cart && cart.lines.length > 0
      ? Math.max(...cart.lines.map((l) => l.prep_minutes))
      : 0;
  const routeInfo = cart?.restaurant
    ? await getDeliveryRouteInfo(db, user.id, cart.restaurant.id, maxPrep)
    : null;

  return (
    <AppShell cityLabel={profile.city ?? "City"} userName={user.name}>
      <CheckoutClient allergens={profile.allergens} routeInfo={routeInfo} />
    </AppShell>
  );
}
