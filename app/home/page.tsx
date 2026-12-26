import { Suspense } from "react";
import { AppShell } from "@/components/AppShell";
import { HomeClient } from "@/components/HomeClient";
import { getDb } from "@/db/client";
import { suggestionContext } from "@/domain/suggestions";
import { requireOnboardedUser } from "@/lib/server-guards";
import { getCityFilterOptions, searchRestaurants } from "@/services/catalogue";
import { getCityWeather } from "@/services/weather";

export const dynamic = "force-dynamic";

function parseOptionalInt(val: string | undefined): number | undefined {
  if (!val || val.trim() === "") return undefined;
  const n = Number(val);
  return Number.isFinite(n) ? n : undefined;
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ user, profile }, params] = await Promise.all([
    requireOnboardedUser("/home"),
    searchParams,
  ]);
  const city = profile.city ?? "Bengaluru";
  const str = (k: string) => {
    const v = params[k];
    return typeof v === "string" ? v : undefined;
  };
  const q = str("q");
  const cuisine = str("cuisine");
  const minRating = parseOptionalInt(str("minRating"));
  const maxEtaMinutes = parseOptionalInt(str("maxEta"));
  const maxPrice = parseOptionalInt(str("maxPrice"));
  const includeClosed = str("includeClosed") === "true";

  const [weather, filterOptions, initialSearch] = await Promise.all([
    getCityWeather(city),
    getCityFilterOptions(getDb(), city),
    searchRestaurants(getDb(), user.id, {
      city,
      query: q || undefined,
      cuisine: cuisine || undefined,
      minRating,
      maxEtaMinutes,
      maxPrice,
      includeClosed: includeClosed || undefined,
      limit: 50,
      maxLimit: 50,
    }),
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
          initialRestaurants={initialSearch.restaurants}
          initialHidden={initialSearch.hidden}
        />
      </Suspense>
    </AppShell>
  );
}
