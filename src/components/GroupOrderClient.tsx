"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Copy, Lock, Trash2, Unlock, Users } from "lucide-react";
import { VegMark, SpiceDots } from "./primitives";
import type { GroupViewOutput } from "@/services/groups";
import { formatRupees } from "@/lib/format";
import { cn } from "@/lib/utils";

const DIET_OPTIONS = [
  { value: "veg", label: "Veg" },
  { value: "jain", label: "Jain" },
  { value: "eggetarian", label: "Eggetarian" },
  { value: "nonveg", label: "Non-veg" },
] as const;

const ALLERGEN_OPTIONS = [
  "dairy",
  "gluten",
  "soy",
  "peanut",
  "tree_nut",
  "egg",
  "shellfish",
] as const;

export function GroupOrderClient({
  token,
  initialGroup,
}: {
  token: string;
  initialGroup: GroupViewOutput;
}) {
  const router = useRouter();
  const [group, setGroup] = useState<GroupViewOutput>(initialGroup);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Guest join form
  const [guestName, setGuestName] = useState("");
  const [guestDiet, setGuestDiet] = useState<"veg" | "jain" | "eggetarian" | "nonveg">("veg");
  const [guestAllergens, setGuestAllergens] = useState<string[]>([]);

  const reload = useCallback(async () => {
    try {
      const res = await fetch(`/api/groups/${encodeURIComponent(token)}`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as GroupViewOutput;
      setGroup(data);
    } catch {
      // keep existing state on transient hiccup
    }
  }, [token]);

  // Live SSE version subscription
  useEffect(() => {
    if (group.expired || group.status === "ordered" || group.status === "closed") {
      return;
    }
    const es = new EventSource(`/api/groups/${encodeURIComponent(token)}/stream`);
    es.addEventListener("version", () => {
      void reload();
    });
    return () => {
      es.close();
    };
  }, [token, reload, group.expired, group.status]);

  async function copyShareLink() {
    const url = `${window.location.origin}/g/${token}`;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    if (!guestName.trim()) {
      setError("Enter a name to continue.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/groups/${encodeURIComponent(token)}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: guestName.trim(),
          diet: guestDiet,
          allergens: guestAllergens,
        }),
      });
      const data = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setError(data.error?.message ?? "Could not join group order.");
        return;
      }
      await reload();
    } catch {
      setError("Could not join group order.");
    } finally {
      setBusy(false);
    }
  }

  async function handleAddDish(dishId: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/groups/${encodeURIComponent(token)}/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dish_id: dishId, quantity: 1, mode: "add" }),
      });
      const data = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setError(data.error?.message ?? "Could not add dish.");
        return;
      }
      await reload();
    } catch {
      setError("Could not add dish.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRemoveItem(itemId: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/groups/${encodeURIComponent(token)}/items/${encodeURIComponent(itemId)}`,
        { method: "DELETE" },
      );
      if (!res.ok) {
        const data = (await res.json()) as { error?: { message?: string } };
        setError(data.error?.message ?? "Could not remove item.");
        return;
      }
      await reload();
    } catch {
      setError("Could not remove item.");
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleLock() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/groups/${encodeURIComponent(token)}/lock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locked: group.status !== "locked" }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: { message?: string } };
        setError(data.error?.message ?? "Could not update lock state.");
        return;
      }
      await reload();
    } catch {
      setError("Could not update lock state.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCheckout() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/groups/${encodeURIComponent(token)}/checkout`, {
        method: "POST",
      });
      const data = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        setError(data.error?.message ?? "Could not prepare group checkout.");
        return;
      }
      router.push("/checkout");
    } catch {
      setError("Could not prepare group checkout.");
    } finally {
      setBusy(false);
    }
  }

  if (group.expired || group.status === "closed") {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-8 text-center">
        <h1 className="text-xl font-bold text-[var(--ink)]">
          This group order is no longer open.
        </h1>
        <p className="mt-2 text-sm text-[var(--ink-muted)]">
          Group links expire after 3 hours.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex h-11 items-center rounded-[10px] bg-[var(--brand)] px-5 text-sm font-semibold text-white"
        >
          Back to Twiggy
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[var(--surface-warm)] p-5">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--brand)]">
            <Users className="h-3.5 w-3.5" />
            Group order · {group.status === "locked" ? "Locked" : group.status === "ordered" ? "Ordered" : "Open"}
          </div>
          <h1 className="mt-1 text-2xl font-bold text-[var(--ink)]">
            {group.restaurant.name}
          </h1>
          <p className="text-sm text-[var(--ink-muted)]">
            {group.restaurant.cuisine} · {group.restaurant.city} · Host places and pays the whole order.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void copyShareLink()}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--ink)]"
          >
            {copied ? <Check className="h-4 w-4 text-[var(--success)]" /> : <Copy className="h-4 w-4" />}
            {copied ? "Link copied" : "Copy link"}
          </button>

          {group.is_host && group.status !== "ordered" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleToggleLock()}
              className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--ink)]"
            >
              {group.status === "locked" ? (
                <>
                  <Unlock className="h-4 w-4" />
                  Unlock
                </>
              ) : (
                <>
                  <Lock className="h-4 w-4" />
                  Lock group
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {group.status === "ordered" && (
        <div className="rounded-2xl border border-[var(--success)]/30 bg-[var(--success-tint)] p-4 text-sm text-[var(--success)]">
          Order placed!{" "}
          {group.is_host && group.order_id && (
            <Link href={`/orders/${group.order_id}`} className="font-semibold underline">
              Track order live
            </Link>
          )}
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl bg-[var(--error-tint)] px-4 py-3 text-sm text-[var(--error)]">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        {/* Left: Join Form or Menu */}
        <div className="space-y-4">
          {!group.my_member && group.status === "open" ? (
            <form
              onSubmit={handleJoin}
              className="space-y-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5"
            >
              <h2 className="text-lg font-bold text-[var(--ink)]">
                Join this group order
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Your diet and allergens apply only to your own dishes. No account needed.
              </p>

              <label className="block space-y-1">
                <span className="text-sm font-medium text-[var(--ink)]">Your name</span>
                <input
                  type="text"
                  required
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="e.g. Rohan"
                  className="h-11 w-full rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-base"
                />
              </label>

              <div className="space-y-1.5">
                <span className="text-sm font-medium text-[var(--ink)]">Diet</span>
                <div className="flex flex-wrap gap-2">
                  {DIET_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setGuestDiet(opt.value)}
                      className={cn(
                        "h-9 rounded-full border px-3.5 text-sm font-medium",
                        guestDiet === opt.value
                          ? "border-[var(--brand)] bg-[var(--brand-tint)] text-[var(--brand)]"
                          : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]",
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-sm font-medium text-[var(--ink)]">Allergens to avoid</span>
                <div className="flex flex-wrap gap-2">
                  {ALLERGEN_OPTIONS.map((a) => {
                    const active = guestAllergens.includes(a);
                    return (
                      <button
                        key={a}
                        type="button"
                        onClick={() =>
                          setGuestAllergens((prev) =>
                            active ? prev.filter((x) => x !== a) : [...prev, a],
                          )
                        }
                        className={cn(
                          "h-9 rounded-full border px-3 text-xs font-medium capitalize",
                          active
                            ? "border-[var(--brand)] bg-[var(--brand-tint)] text-[var(--brand)]"
                            : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink-muted)]",
                        )}
                      >
                        {a.replace("_", " ")}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="h-11 w-full rounded-[10px] bg-[var(--brand)] text-sm font-semibold text-white hover:bg-[var(--brand-hover)] disabled:opacity-50"
              >
                {busy ? "Joining..." : "Join and pick dishes"}
              </button>
            </form>
          ) : (
            <div className="space-y-3">
              {group.my_member && (
                <p className="text-sm text-[var(--ink-muted)]">
                  Picking as <span className="font-semibold text-[var(--ink)]">{group.my_member.display_name}</span> ({group.my_member.diet}
                  {group.my_member.allergens.length > 0 ? `, avoid ${group.my_member.allergens.join(", ")}` : ""}).
                </p>
              )}
              {group.status === "locked" && (
                <p className="rounded-xl bg-[var(--warning-tint)] px-4 py-2.5 text-sm text-[var(--warning)]">
                  The host has locked this order.
                </p>
              )}
              <div className="divide-y divide-[var(--line)] rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
                {group.menu.map((dish) => (
                  <div
                    key={dish.id}
                    className={cn(
                      "flex items-center justify-between gap-4 p-4",
                      !dish.eligible && "opacity-60",
                    )}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2">
                        <VegMark type={dish.veg_type} />
                        <p className="truncate font-semibold text-[var(--ink)]">{dish.name}</p>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
                        <span className="font-semibold text-[var(--ink)] tabular-nums">
                          {formatRupees(dish.price)}
                        </span>
                        <SpiceDots level={dish.spice_level} />
                      </div>
                      {!dish.eligible && dish.blocked_reasons.length > 0 && (
                        <p className="text-xs text-[var(--error)]">
                          Blocked for you: {dish.blocked_reasons.join(", ")}
                        </p>
                      )}
                    </div>
                    {group.my_member && group.status === "open" && (
                      <button
                        type="button"
                        disabled={!dish.eligible || busy}
                        onClick={() => void handleAddDish(dish.id)}
                        className="h-9 shrink-0 rounded-full border border-[var(--brand)] px-4 text-xs font-semibold text-[var(--brand)] hover:bg-[var(--brand-tint)] disabled:border-[var(--line)] disabled:text-[var(--ink-muted)]"
                      >
                        ADD
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Live Group Summary */}
        <aside className="h-fit space-y-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[var(--ink)]">
              Everyone&apos;s picks
            </h2>
            <span className="text-xs text-[var(--ink-muted)] tabular-nums">
              {group.item_count} {group.item_count === 1 ? "item" : "items"}
            </span>
          </div>

          {group.members.length === 0 || group.item_count === 0 ? (
            <p className="py-4 text-center text-sm text-[var(--ink-muted)]">
              Waiting for friends. Share the link.
            </p>
          ) : (
            <div className="space-y-4">
              {group.members.map((m) => (
                <div key={m.id} className="space-y-1.5 border-b border-[var(--line)] pb-3 last:border-b-0 last:pb-0">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-[var(--ink)]">
                      {m.display_name} {m.is_host ? "(Host)" : ""}
                    </span>
                    <span className="text-xs text-[var(--ink-muted)] capitalize">{m.diet}</span>
                  </div>
                  {m.items.length === 0 ? (
                    <p className="text-xs text-[var(--ink-muted)]">No items yet</p>
                  ) : (
                    <ul className="space-y-1">
                      {m.items.map((it) => {
                        const canDelete =
                          group.status !== "ordered" &&
                          (group.is_host || group.my_member?.id === m.id);
                        return (
                          <li key={it.id} className="flex items-center justify-between gap-2 text-xs">
                            <span className="truncate text-[var(--ink)]">
                              {it.quantity} × {it.dish_name}
                            </span>
                            <div className="flex shrink-0 items-center gap-1.5">
                              <span className="tabular-nums text-[var(--ink-muted)]">
                                {formatRupees(it.line_total)}
                              </span>
                              {canDelete && (
                                <button
                                  type="button"
                                  aria-label={`Remove ${it.dish_name}`}
                                  onClick={() => void handleRemoveItem(it.id)}
                                  className="text-[var(--ink-muted)] hover:text-[var(--error)]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between border-t border-[var(--line)] pt-3 text-sm font-bold text-[var(--ink)]">
            <span>Subtotal</span>
            <span className="tabular-nums">{formatRupees(group.subtotal)}</span>
          </div>

          {group.is_host && group.status !== "ordered" && (
            <button
              type="button"
              disabled={busy || group.item_count === 0}
              onClick={() => void handleCheckout()}
              className="h-11 w-full rounded-[10px] bg-[var(--brand)] text-sm font-semibold text-white hover:bg-[var(--brand-hover)] disabled:bg-[var(--brand-disabled)]"
            >
              Place order for everyone
            </button>
          )}
        </aside>
      </div>
    </div>
  );
}
