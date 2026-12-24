import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { getServerSessionUser, isGoogleAuthConfigured } from "@/lib/server-guards";

export const dynamic = "force-dynamic";

export default async function SignupPage() {
  const user = await getServerSessionUser();
  if (user) {
    redirect("/home");
  }
  return (
    <Suspense>
      <AuthForm mode="signup" googleEnabled={isGoogleAuthConfigured()} />
    </Suspense>
  );
}
