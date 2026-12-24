import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { HomeClient } from "@/components/HomeClient";
import { requireOnboardedUser } from "@/lib/server-guards";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { user, profile } = await requireOnboardedUser("/home");

  return (
    <AppShell
      cityLabel={profile.city ?? "City"}
      userName={user.name}
      showCartPanel
    >
      <Suspense>
        <HomeClient
          city={profile.city ?? "Bengaluru"}
          diet={profile.diet ?? "veg"}
          budgetDefault={profile.budgetDefault}
        />
      </Suspense>
    </AppShell>
  );
}
