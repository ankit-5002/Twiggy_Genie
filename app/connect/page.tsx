import { AppShell } from "@/components/AppShell";
import { ConnectClient } from "@/components/ConnectClient";
import { getConfig } from "@/lib/config";
import { requireOnboardedUser } from "@/lib/server-guards";

export const dynamic = "force-dynamic";

export default async function ConnectPage() {
  const { user, profile } = await requireOnboardedUser("/connect");
  const appUrl = getConfig().APP_URL.replace(/\/+$/, "");

  return (
    <AppShell cityLabel={profile.city ?? "City"} userName={user.name}>
      <ConnectClient appUrl={appUrl} mcpUrl={`${appUrl}/mcp`} />
    </AppShell>
  );
}
