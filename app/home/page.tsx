import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { HomeClient } from "@/components/HomeClient";
import { suggestionContext } from "@/domain/suggestions";
import { requireOnboardedUser } from "@/lib/server-guards";
import { getCityWeather } from "@/services/weather";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { user, profile } = await requireOnboardedUser("/home");
  const weather = await getCityWeather(profile.city);
  const suggestion = weather ? suggestionContext(new Date(), weather) : null;

  return (
    <AppShell
      cityLabel={profile.city ?? "City"}
      userName={user.name}
      showCartPanel={false}
    >
      <Suspense>
        <HomeClient
          userName={user.name}
          city={profile.city ?? "Bengaluru"}
          diet={profile.diet ?? "veg"}
          budgetDefault={profile.budgetDefault}
          weatherHeadline={suggestion?.headline ?? null}
          weatherQuery={suggestion?.dishNames[0] ?? null}
        />
      </Suspense>
    </AppShell>
  );
}
