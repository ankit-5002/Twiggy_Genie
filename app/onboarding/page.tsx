import { redirect } from "next/navigation";
import { ProfileForm } from "@/components/ProfileForm";
import { getDb } from "@/db/client";
import { requireSignedInUser } from "@/lib/server-guards";
import { ensureProfile } from "@/services/profile";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const user = await requireSignedInUser("/onboarding");
  const profile = await ensureProfile(getDb(), user.id);

  if (profile.onboardedAt && profile.city && profile.diet) {
    redirect("/home");
  }

  return (
    <div className="mx-auto min-h-screen max-w-lg px-4 py-10">
      <p className="text-xl font-bold tracking-tight text-[var(--brand)]">
        Twiggy
      </p>
      <h1 className="mt-4 text-2xl font-bold text-[var(--ink)]">
        Set your food preferences
      </h1>
      <p className="mt-1 text-sm text-[var(--ink-muted)]">
        We use these on every search, menu, and order to keep your food safe.
      </p>
      <div
        className="mt-6 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6"
        style={{ boxShadow: "var(--shadow-card)" }}
      >
        <ProfileForm
          mode="onboarding"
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
      </div>
    </div>
  );
}
