import { getCustomerUsualsSummary } from "@/agent/memory";
import { AppShell } from "@/components/AppShell";
import { GenieClient } from "@/components/GenieClient";
import { getDb } from "@/db/client";
import { suggestionContext } from "@/domain/suggestions";
import { getConfig } from "@/lib/config";
import { requireOnboardedUser } from "@/lib/server-guards";
import { getCityWeather } from "@/services/weather";

export const dynamic = "force-dynamic";

export default async function GeniePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { user, profile } = await requireOnboardedUser("/genie");
  const params = await searchParams;
  const [usualsLine, weather] = await Promise.all([
    getCustomerUsualsSummary(getDb(), user.id),
    getCityWeather(profile.city),
  ]);
  const weatherHeadline = weather
    ? suggestionContext(new Date(), weather).headline
    : null;
  const voiceEnabled = Boolean(getConfig().SARVAM_API_KEY);

  return (
    <AppShell
      cityLabel={profile.city ?? "City"}
      userName={user.name}
      showCartPanel={false}
      hideFooter
      lockViewport
    >
      <GenieClient
        initialQuery={params.q ?? ""}
        usualsLine={usualsLine}
        weatherHeadline={weatherHeadline}
        voiceEnabled={voiceEnabled}
      />
    </AppShell>
  );
}
