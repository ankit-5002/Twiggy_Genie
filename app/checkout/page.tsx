import { AppShell } from "@/components/AppShell";
import { CheckoutClient } from "@/components/CheckoutClient";
import { requireOnboardedUser } from "@/lib/server-guards";

export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  const { user, profile } = await requireOnboardedUser("/checkout");
  return (
    <AppShell cityLabel={profile.city ?? "City"} userName={user.name}>
      <CheckoutClient allergens={profile.allergens} />
    </AppShell>
  );
}
