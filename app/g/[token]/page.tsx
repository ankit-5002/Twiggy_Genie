import { cookies } from "next/headers";
import Link from "next/link";
import { GroupOrderClient } from "@/components/GroupOrderClient";
import { getDb } from "@/db/client";
import { getAuth } from "@/lib/auth";
import { guestCookieName } from "@/lib/group-cookie";
import { getGroupView } from "@/services/groups";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";

export default async function GroupOrderPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const reqHeaders = await headers();
  const cookieStore = await cookies();

  let hostUserId: string | null = null;
  try {
    const session = await getAuth().api.getSession({ headers: reqHeaders });
    hostUserId = session?.user?.id ?? null;
  } catch {
    hostUserId = null;
  }
  const guestSecret = cookieStore.get(guestCookieName(token))?.value ?? null;

  let group = null;
  try {
    group = await getGroupView(getDb(), token, { hostUserId, guestSecret });
  } catch {
    group = null;
  }

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 py-6">
      <div className="mb-4 flex items-center justify-between">
        <Link href="/home" className="text-lg font-extrabold text-[var(--brand)]">
          Twiggy
        </Link>
      </div>
      {group ? (
        <GroupOrderClient token={token} initialGroup={group} />
      ) : (
        <div className="mx-auto max-w-lg rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-8 text-center">
          <h1 className="text-xl font-bold text-[var(--ink)]">
            This group order is no longer open.
          </h1>
          <p className="mt-2 text-sm text-[var(--ink-muted)]">
            The link may be invalid or expired.
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex h-11 items-center rounded-[10px] bg-[var(--brand)] px-5 text-sm font-semibold text-white"
          >
            Back to Twiggy
          </Link>
        </div>
      )}
    </main>
  );
}
