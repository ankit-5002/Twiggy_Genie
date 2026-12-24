import Link from "next/link";
import { Sparkles } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { requireOnboardedUser } from "@/lib/server-guards";

export const dynamic = "force-dynamic";

export default async function GeniePlaceholderPage() {
  const { user, profile } = await requireOnboardedUser("/genie");
  return (
    <AppShell cityLabel={profile.city ?? "City"} userName={user.name} showCartPanel>
      <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--line)] bg-[var(--surface-warm)] px-6 py-16 text-center">
        <Sparkles className="h-8 w-8 text-[var(--brand)]" />
        <h1 className="mt-3 text-2xl font-bold text-[var(--ink)]">
          Genie chat arrives in Phase 8
        </h1>
        <p className="mt-2 max-w-md text-sm text-[var(--ink-muted)]">
          You can already browse safe restaurants, build your cart, preview, and
          place live-tracked orders right now.
        </p>
        <Link
          href="/home"
          className="mt-6 inline-flex h-11 items-center justify-center rounded-[10px] bg-[var(--brand)] px-6 text-sm font-semibold text-white hover:bg-[var(--brand-hover)]"
        >
          Browse restaurants
        </Link>
      </div>
    </AppShell>
  );
}
