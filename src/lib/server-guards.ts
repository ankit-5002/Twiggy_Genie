import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/db/client";
import { getAuth } from "@/lib/auth";
import { ensureProfile, type ProfileRecord } from "@/services/profile";

export function isGoogleAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim(),
  );
}

export async function getServerSessionUser(): Promise<{
  id: string;
  name: string;
  email: string;
} | null> {
  const h = await headers();
  const session = await getAuth().api.getSession({ headers: h });
  if (!session?.user) {
    return null;
  }
  return {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
  };
}

export async function requireSignedInUser(nextPath: string): Promise<{
  id: string;
  name: string;
  email: string;
}> {
  const user = await getServerSessionUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  return user;
}

export async function requireOnboardedUser(nextPath: string): Promise<{
  user: { id: string; name: string; email: string };
  profile: ProfileRecord;
}> {
  const user = await requireSignedInUser(nextPath);
  const profile = await ensureProfile(getDb(), user.id);
  if (!profile.onboardedAt || !profile.city || !profile.diet) {
    redirect("/onboarding");
  }
  return { user, profile };
}
