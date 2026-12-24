"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, Plug } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { ProfileForm } from "./ProfileForm";
import { useToast } from "./ToastProvider";
import type { ApiProfile } from "./types";

export function ProfilePageClient({
  initial,
  email,
}: {
  initial: ApiProfile;
  email: string;
}) {
  const router = useRouter();
  const { showToast } = useToast();

  async function handleLogout() {
    await authClient.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[var(--ink)]">Profile</h1>
        <p className="mt-1 text-sm text-[var(--ink-muted)]">{email}</p>
      </div>

      <div
        className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-6"
        style={{ boxShadow: "var(--shadow-card)" }}
      >
        <ProfileForm
          mode="edit"
          initial={initial}
          onSaved={() => {
            showToast("Profile saved", "success");
            router.refresh();
          }}
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface-warm)] p-4">
        <Link
          href="/connect"
          className="inline-flex h-11 items-center gap-2 text-sm font-semibold text-[var(--brand)] hover:underline"
        >
          <Plug className="h-4 w-4" />
          Connect an AI assistant (MCP)
        </Link>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex h-11 items-center gap-2 rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--error)] hover:bg-[var(--error-tint)]"
        >
          <LogOut className="h-4 w-4" />
          Log out
        </button>
      </div>
    </div>
  );
}
