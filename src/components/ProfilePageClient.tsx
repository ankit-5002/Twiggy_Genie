"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronRight,
  LogOut,
  MapPin,
  Plug,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Wallet,
} from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { formatRupees } from "@/lib/format";
import { clearCartClientCache } from "./CartContext";
import { Modal } from "./primitives";
import { ProfileForm } from "./ProfileForm";
import { useToast } from "./ToastProvider";
import type { ApiProfile } from "./types";

const DIET_LABELS: Readonly<Record<string, string>> = {
  veg: "Vegetarian",
  jain: "Jain",
  eggetarian: "Eggetarian",
  nonveg: "Non-veg",
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}

export function ProfilePageClient({
  initial,
  userName,
  email,
}: {
  initial: ApiProfile;
  userName?: string;
  email: string;
}) {
  const router = useRouter();
  const { showToast } = useToast();
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const displayName = userName?.trim() || email.split("@")[0] || "Diner";
  const initials = getInitials(displayName);
  const allergenCount = initial.allergens.length + initial.avoid_terms.length;

  async function handleLogout() {
    setLoggingOut(true);
    try {
      clearCartClientCache();
      await authClient.signOut();
      setLogoutOpen(false);
      router.push("/");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10 pt-3 sm:pt-5">
      <div>
        <Link
          href="/home"
          className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)] transition-colors hover:text-[var(--brand-cta)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to home
        </Link>
        <h1 className="text-2xl font-extrabold tracking-tight text-[var(--ink)] sm:text-3xl">
          Profile &amp; preferences
        </h1>
        <p className="mt-1 text-sm text-[var(--ink-muted)]">
          These safety rules apply automatically across the website, Genie chat,
          and any connected AI assistant.
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[300px_1fr]">
        {/* Left column: identity card & quick links */}
        <aside className="space-y-4 lg:sticky lg:top-20">
          <div className="overflow-hidden rounded-3xl bg-[var(--ink)] p-5 text-white">
            <div className="flex items-center gap-3.5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--brand)] text-base font-extrabold tracking-wide text-white">
                {initials}
              </span>
              <div className="min-w-0">
                <p className="truncate text-base font-bold leading-tight">
                  {displayName}
                </p>
                <p className="mt-0.5 truncate text-xs text-white/70">{email}</p>
              </div>
            </div>

            <div className="mt-5 space-y-2 border-t border-white/10 pt-4 text-xs">
              <div className="flex items-center justify-between text-white/80">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-white/60" />
                  City
                </span>
                <span className="font-semibold text-white">
                  {initial.city ?? "Not set"}
                </span>
              </div>
              <div className="flex items-center justify-between text-white/80">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-white/60" />
                  Diet
                </span>
                <span className="font-semibold text-white">
                  {initial.diet ? DIET_LABELS[initial.diet] ?? initial.diet : "Not set"}
                </span>
              </div>
              <div className="flex items-center justify-between text-white/80">
                <span>Blocked rules</span>
                <span className="font-mono font-semibold text-white">
                  {allergenCount === 0
                    ? "None"
                    : `${allergenCount} active`}
                </span>
              </div>
              <div className="flex items-center justify-between text-white/80">
                <span className="inline-flex items-center gap-1.5">
                  <Wallet className="h-3.5 w-3.5 text-white/60" />
                  Budget limit
                </span>
                <span className="font-mono font-semibold text-white">
                  {initial.budget_default
                    ? formatRupees(initial.budget_default)
                    : "No limit"}
                </span>
              </div>
            </div>
          </div>

          <div
            className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            <Link
              href="/connect"
              className="flex items-center justify-between gap-3 border-b border-[var(--line)] px-4 py-3.5 transition-colors hover:bg-[var(--surface-warm)]/65"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-tint)] text-[var(--brand-cta)]">
                  <Plug className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-bold text-[var(--ink)]">
                    Connect assistant
                  </p>
                  <p className="text-xs text-[var(--ink-muted)]">
                    MCP tokens &amp; setup
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-[var(--ink-muted)]" />
            </Link>

            <Link
              href="/orders"
              className="flex items-center justify-between gap-3 border-b border-[var(--line)] px-4 py-3.5 transition-colors hover:bg-[var(--surface-warm)]/65"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-warm)] text-[var(--ink)]">
                  <ShoppingBag className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-bold text-[var(--ink)]">
                    Your orders
                  </p>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Track or reorder
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-[var(--ink-muted)]" />
            </Link>

            <Link
              href="/genie"
              className="flex items-center justify-between gap-3 px-4 py-3.5 transition-colors hover:bg-[var(--surface-warm)]/65"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-warm)] text-[var(--brand-cta)]">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-bold text-[var(--ink)]">
                    Ask Genie
                  </p>
                  <p className="text-xs text-[var(--ink-muted)]">
                    AI ordering chat
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-[var(--ink-muted)]" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setLogoutOpen(true)}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-[var(--error)]/30 bg-[var(--error-tint)]/55 text-sm font-semibold text-[var(--error)] transition-colors hover:bg-[var(--error-tint)]"
          >
            <LogOut className="h-4 w-4" />
            Log out
          </button>
        </aside>

        {/* Right column: preferences form */}
        <section
          className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]"
          style={{ boxShadow: "var(--shadow-card)" }}
        >
          <div className="border-b border-[var(--line)] bg-[var(--surface-warm)]/65 px-6 py-4">
            <h2 className="text-base font-bold text-[var(--ink)]">
              Dining &amp; safety settings
            </h2>
            <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
              Changes take effect immediately for search, cart, and checkout.
            </p>
          </div>
          <div className="p-6">
            <ProfileForm
              mode="edit"
              initial={initial}
              onSaved={() => {
                showToast("Profile saved", "success");
                router.refresh();
              }}
            />
          </div>
        </section>
      </div>

      <Modal
        open={logoutOpen}
        title="Log out of Twiggy?"
        onClose={() => {
          if (!loggingOut) setLogoutOpen(false);
        }}
      >
        <p className="text-sm text-[var(--ink-muted)]">
          You&apos;ll need to sign in again to place orders, track deliveries, or
          chat with Genie.
        </p>
        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            disabled={loggingOut}
            onClick={() => setLogoutOpen(false)}
            className="h-10 rounded-xl border border-[var(--line)] px-4 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--surface-warm)] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={loggingOut}
            onClick={() => void handleLogout()}
            className="h-10 rounded-xl bg-[var(--error)] px-4 text-sm font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-50"
          >
            {loggingOut ? "Logging out..." : "Yes, log out"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
