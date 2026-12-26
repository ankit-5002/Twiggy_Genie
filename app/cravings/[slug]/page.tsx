import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { CravingClient } from "@/components/CravingClient";
import { getDb } from "@/db/client";
import { getCravingBySlug } from "@/lib/food-images";
import { requireOnboardedUser } from "@/lib/server-guards";
import { searchRestaurants } from "@/services/catalogue";

export const dynamic = "force-dynamic";

export default async function CravingPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const craving = getCravingBySlug(slug);
  if (!craving) {
    notFound();
  }

  const { user, profile } = await requireOnboardedUser(`/cravings/${craving.slug}`);
  const city = profile.city ?? "Bengaluru";

  const result = await searchRestaurants(getDb(), user.id, {
    city,
    cuisine: craving.cuisine,
    includeClosed: true,
    limit: 50,
    maxLimit: 50,
  });

  return (
    <AppShell cityLabel={city} userName={user.name} showCartPanel={false}>
      <CravingClient
        craving={craving}
        city={city}
        profileDiet={profile.diet ?? "veg"}
        restaurants={result.restaurants}
        hidden={result.hidden}
      />
    </AppShell>
  );
}
