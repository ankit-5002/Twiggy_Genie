import { AppShell } from "@/components/AppShell";
import { ProfilePageClient } from "@/components/ProfilePageClient";
import { requireOnboardedUser } from "@/lib/server-guards";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const { user, profile } = await requireOnboardedUser("/profile");
  return (
    <AppShell cityLabel={profile.city ?? "City"} userName={user.name}>
      <ProfilePageClient
        userName={user.name}
        email={user.email}
        initial={{
          user_id: profile.userId,
          address_text: profile.addressText,
          city: profile.city,
          lat: profile.lat,
          lng: profile.lng,
          diet: profile.diet,
          allergens: profile.allergens,
          avoid_terms: profile.avoidTerms,
          budget_default: profile.budgetDefault,
          onboarded_at: profile.onboardedAt?.toISOString() ?? null,
          updated_at: profile.updatedAt.toISOString(),
        }}
      />
    </AppShell>
  );
}
