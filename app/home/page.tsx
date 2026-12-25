import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { HomeClient } from "@/components/HomeClient";
import { getDb } from "@/db/client";
import { suggestionContext } from "@/domain/suggestions";
import { requireOnboardedUser } from "@/lib/server-guards";
import { getCityFilterOptions } from "@/services/catalogue";
import { getCityWeather } from "@/services/weather";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { user, profile } = await requireOnboardedUser("/home");
  const city = profile.city ?? "Bengaluru";
  const [weather, filterOptions] = await Promise.all([
    getCityWeather(city),
    getCityFilterOptions(getDb(), city),
  ]);
  const suggestion = weather ? suggestionContext(new Date(), weather) : null;

  return (
    <AppShell
      cityLabel={city}
      userName={user.name}
      showCartPanel={false}
    >
      <Suspense>
        <HomeClient
          userName={user.name}
          city={city}
          diet={profile.diet ?? "veg"}
          budgetDefault={profile.budgetDefault}
          weatherHeadline={suggestion?.headline ?? null}
          weatherQuery={suggestion?.dishNames[0] ?? null}
          availableOpenCuisines={filterOptions.openCuisines}
          availableAllCuisines={filterOptions.allCuisines}
          hasClosedRestaurants={filterOptions.hasClosedRestaurants}
        />
      </Suspense>
    </AppShell>
  );
}
