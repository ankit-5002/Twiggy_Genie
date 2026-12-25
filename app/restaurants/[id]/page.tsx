import { notFound } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { MenuClient } from "@/components/MenuClient";
import { getDb } from "@/db/client";
import { requireOnboardedUser } from "@/lib/server-guards";
import { getMenu } from "@/services/catalogue";

export const dynamic = "force-dynamic";

export default async function RestaurantMenuPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { user, profile } = await requireOnboardedUser(`/restaurants/${id}`);

  let menu;
  try {
    menu = await getMenu(getDb(), user.id, id);
  } catch {
    notFound();
  }

  return (
    <AppShell
      cityLabel={profile.city ?? "City"}
      userName={user.name}
      showCartPanel={false}
    >
      <MenuClient menu={menu} />
    </AppShell>
  );
}
