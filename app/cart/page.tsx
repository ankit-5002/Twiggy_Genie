import { AppShell } from "@/components/AppShell";
import { CartPageClient } from "@/components/CartPageClient";
import { requireOnboardedUser } from "@/lib/server-guards";

export const dynamic = "force-dynamic";

export default async function CartPage() {
  const { user, profile } = await requireOnboardedUser("/cart");
  return (
    <AppShell cityLabel={profile.city ?? "City"} userName={user.name}>
      <CartPageClient />
    </AppShell>
  );
}
