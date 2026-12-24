import { getCustomerUsualsSummary } from "@/agent/memory";
import { AppShell } from "@/components/AppShell";
import { GenieClient } from "@/components/GenieClient";
import { getDb } from "@/db/client";
import { requireOnboardedUser } from "@/lib/server-guards";

export const dynamic = "force-dynamic";

export default async function GeniePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { user, profile } = await requireOnboardedUser("/genie");
  const params = await searchParams;
  const usualsLine = await getCustomerUsualsSummary(getDb(), user.id);

  return (
    <AppShell
      cityLabel={profile.city ?? "City"}
      userName={user.name}
      showCartPanel
    >
      <GenieClient
        initialQuery={params.q ?? ""}
        usualsLine={usualsLine}
      />
    </AppShell>
  );
}
