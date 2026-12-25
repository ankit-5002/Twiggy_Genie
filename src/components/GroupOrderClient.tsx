"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Lock,
  Search,
  ShieldCheck,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Star,
  Timer,
  Trash2,
  Unlock,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { SpiceDots, VegMark } from "./primitives";
import type { GroupDishView, GroupViewOutput } from "@/services/groups";
import {
  assignUniqueDishImages,
  getDishImage,
} from "@/lib/food-images";
import { formatMinutes, formatRupees } from "@/lib/format";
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

const VARIANT_RE = /\s*\((Regular|Large|Combo|Special)\)\s*$/i;

function splitDishName(name: string): { base: string; variant: string | null } {
  const m = VARIANT_RE.exec(name);
  if (!m) return { base: name, variant: null };
  return {
    base: name.replace(VARIANT_RE, "").trim(),
    variant: m[1] ?? null,
  };
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

export interface GroupProfileDefaults {
  diet: "veg" | "jain" | "eggetarian" | "nonveg";
  allergens: string[];
  budgetDefault: number | null;
}

export function GroupOrderClient({
  token,
  initialGroup,
  profileDefaults = null,
}: {
  token: string;
  initialGroup: GroupViewOutput;
  profileDefaults?: GroupProfileDefaults | null;
}) {
  const router = useRouter();
  const [group, setGroup] = useState<GroupViewOutput>(initialGroup);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [busyDishId, setBusyDishId] = useState<string | null>(null);
  const [menuQuery, setMenuQuery] = useState("");
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [prefsTab, setPrefsTab] = useState<"diet" | "allergens" | "budget">("diet");
  const [prefsSaving, setPrefsSaving] = useState(false);
  const [prefDiet, setPrefDiet] = useState<
    "veg" | "jain" | "eggetarian" | "nonveg"
  >(initialGroup.my_member?.diet ?? "veg");
  const [prefAllergens, setPrefAllergens] = useState<string[]>(
    initialGroup.my_member?.allergens ?? [],
  );
  const [groupBudget, setGroupBudget] = useState<number | null>(null);
  const [prefBudgetDraft, setPrefBudgetDraft] = useState<string>("");
  const [conflictWarning, setConflictWarning] = useState<string[]>([]);

  // Restore optional per-group budget cap for this invite link
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const saved = window.localStorage.getItem(`twiggy_group_budget_${token}`);
        if (saved) {
          const parsed = Number(saved);
          if (Number.isFinite(parsed) && parsed > 0) {
            setGroupBudget(Math.round(parsed));
          }
        }
      } catch {
        // ignore storage errors
      }
    });
    return () => {
      cancelled = true;
    };
  }, [token]);

  // Guest join form
  const [guestName, setGuestName] = useState("");
  const [guestDiet, setGuestDiet] = useState<
    "veg" | "jain" | "eggetarian" | "nonveg"
  >("veg");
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
    const es = new EventSource(
      `/api/groups/${encodeURIComponent(token)}/stream`,
    );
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
    setBusyDishId(dishId);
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
      setBusyDishId(null);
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
      const res = await fetch(
        `/api/groups/${encodeURIComponent(token)}/checkout`,
        { method: "POST" },
      );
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

  function openPrefsModal() {
    if (group.my_member) {
      setPrefDiet(group.my_member.diet);
      setPrefAllergens(group.my_member.allergens);
    }
    setPrefBudgetDraft(groupBudget !== null ? String(groupBudget) : "");
    setPrefsTab("diet");
    setPrefsOpen(true);
  }

  function applyMyProfilePreset() {
    const base = profileDefaults ?? {
      diet: group.my_member?.diet ?? "veg",
      allergens: group.my_member?.allergens ?? [],
      budgetDefault: null,
    };
    setPrefDiet(base.diet);
    setPrefAllergens([...base.allergens]);
    setPrefBudgetDraft(
      base.budgetDefault !== null ? String(base.budgetDefault) : "",
    );
  }

  function applyAllowAllPreset() {
    setPrefDiet("nonveg");
    setPrefAllergens([]);
    setPrefBudgetDraft("");
  }

  async function handleSavePreferences(e: React.FormEvent) {
    e.preventDefault();
    if (!group.my_member) return;
    setPrefsSaving(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/groups/${encodeURIComponent(token)}/preferences`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            diet: prefDiet,
            allergens: prefAllergens,
          }),
        },
      );
      const data = (await res.json()) as {
        error?: { message?: string };
        conflicting_items?: string[];
      };
      if (!res.ok) {
        setError(data.error?.message ?? "Could not update preferences.");
        return;
      }

      const rawBudget = prefBudgetDraft.trim();
      if (!rawBudget) {
        setGroupBudget(null);
        try {
          window.localStorage.removeItem(`twiggy_group_budget_${token}`);
        } catch {
          // ignore
        }
      } else {
        const num = Number(rawBudget);
        if (Number.isFinite(num) && num > 0) {
          const rounded = Math.round(num);
          setGroupBudget(rounded);
          try {
            window.localStorage.setItem(
              `twiggy_group_budget_${token}`,
              String(rounded),
            );
          } catch {
            // ignore
          }
        }
      }

      setConflictWarning(data.conflicting_items ?? []);
      setPrefsOpen(false);
      await reload();
    } catch {
      setError("Could not update preferences.");
    } finally {
      setPrefsSaving(false);
    }
  }

  const dishImages = useMemo(
    () =>
      assignUniqueDishImages(
        group.menu.map((d) => ({
          id: d.id,
          name: d.name,
          base_name: splitDishName(d.name).base,
        })),
      ),
    [group.menu],
  );

  const { openDishes, blockedDishes } = useMemo(() => {
    const q = menuQuery.trim().toLowerCase();
    const filtered = q
      ? group.menu.filter((d) => d.name.toLowerCase().includes(q))
      : group.menu;
    const withinBudget = (d: GroupDishView) =>
      groupBudget === null || d.price <= groupBudget;
    return {
      openDishes: filtered.filter((d) => d.eligible && withinBudget(d)),
      blockedDishes: filtered.filter((d) => !d.eligible || !withinBudget(d)),
    };
  }, [group.menu, menuQuery, groupBudget]);

  if (group.expired || group.status === "closed") {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-10 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--surface-warm)] text-[var(--ink-muted)]">
          <Users className="h-6 w-6" />
        </span>
        <h1 className="mt-4 text-xl font-bold text-[var(--ink)]">
          This group order is no longer open.
        </h1>
        <p className="mt-2 text-sm text-[var(--ink-muted)]">
          Group invite links expire automatically after 3 hours.
        </p>
        <Link
          href="/home"
          className="mt-6 inline-flex h-11 items-center rounded-xl bg-[var(--brand-cta)] px-6 text-sm font-bold text-white transition-colors hover:bg-[var(--brand-hover)]"
        >
          Back to Twiggy
        </Link>
      </div>
    );
  }

  const statusMeta =
    group.status === "locked"
      ? {
          label: "Locked",
          cls: "bg-[var(--warning-tint)] text-[var(--warning)]",
          dot: "bg-[var(--warning)]",
        }
      : group.status === "ordered"
        ? {
            label: "Ordered",
            cls: "bg-[var(--success-tint)] text-[var(--success)]",
            dot: "bg-[var(--success)]",
          }
        : {
            label: "Open · Live",
            cls: "bg-[var(--success-tint)] text-[var(--rating-green)]",
            dot: "bg-[var(--rating-green)] animate-pulse",
          };

  function renderDishCard(dish: GroupDishView) {
    const overBudget = groupBudget !== null && dish.price > groupBudget;
    const blocked = !dish.eligible || overBudget;
    const displayReasons = [
      ...dish.blocked_reasons,
      ...(overBudget && groupBudget !== null
        ? [`Over your ₹${groupBudget} group budget`]
        : []),
    ];
    const { base, variant } = splitDishName(dish.name);
    const isBestseller = !blocked && dish.rating >= 4.4;
    const addingThis = busyDishId === dish.id;

    return (
      <article
        key={dish.id}
        className={cn(
          "flex items-center justify-between gap-4 rounded-2xl border p-4 transition-shadow sm:p-5",
          blocked
            ? "border-[var(--line)] bg-[var(--blocked-tint)] opacity-85"
            : "border-[var(--line)] bg-[var(--surface)] hover:shadow-[var(--shadow-card)]",
        )}
      >
        <div className="min-w-0 flex-1 space-y-2.5">
          {/* Row 1: Dietary mark + tags */}
          <div className="flex flex-wrap items-center gap-1.5">
            <VegMark type={dish.veg_type} />
            {isBestseller && (
              <span className="rounded-full bg-[var(--brand-tint)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--brand-cta)]">
                Bestseller
              </span>
            )}
            {dish.jain_friendly && (
              <span className="rounded-full bg-[var(--success-tint)] px-2 py-0.5 text-[10px] font-semibold text-[var(--success)]">
                Jain friendly
              </span>
            )}
            {variant && (
              <span className="rounded-full border border-[var(--line)] bg-[var(--surface-warm)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ink-muted)]">
                {variant}
              </span>
            )}
          </div>

          {/* Row 2: Dish name + Price */}
          <div className="space-y-0.5">
            <h3 className="text-base font-bold leading-snug text-[var(--ink)] sm:text-[17px]">
              {base}
            </h3>
            <p className="font-mono text-base font-bold tabular-nums text-[var(--ink)]">
              {formatRupees(dish.price)}
            </p>
          </div>

          {/* Row 3: Rating · Prep Time · Spice */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-tint)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--rating-green)]">
              <Star className="h-3 w-3 fill-current" />
              {dish.rating.toFixed(1)}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-warm)] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[var(--ink-muted)]">
              <Timer className="h-3 w-3 shrink-0" />
              {formatMinutes(dish.prep_minutes)}
            </span>
            {dish.spice_level === 0 ? (
              <span className="rounded-full bg-[var(--surface-warm)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-muted)]">
                Mild
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full bg-[var(--surface-warm)] px-2 py-0.5">
                <SpiceDots level={dish.spice_level} />
              </span>
            )}
          </div>

          {/* Row 4: Allergens or Blocked Reason */}
          {!blocked && dish.allergens.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              <span className="text-[11px] font-medium text-[var(--ink-muted)]">
                Contains:
              </span>
              {dish.allergens.map((a) => (
                <span
                  key={a}
                  className="rounded-md border border-[var(--line)] bg-[var(--surface-page)] px-1.5 py-0.5 text-[10px] font-medium capitalize text-[var(--ink-muted)]"
                >
                  {a.replace("_", " ")}
                </span>
              ))}
            </div>
          )}

          {blocked && displayReasons.length > 0 && (
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--blocked)]">
              <Lock className="h-3 w-3 shrink-0" />
              <span>{displayReasons.join(", ")}</span>
            </div>
          )}
        </div>

        {/* Dish Photo + Floating Action Button */}
        <div className="flex shrink-0 flex-col items-center">
          <div className="h-24 w-24 overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface-warm)] sm:h-28 sm:w-28">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={dishImages.get(dish.id) ?? getDishImage(base, dish.id)}
              alt={base}
              className={cn(
                "h-full w-full object-cover",
                blocked && "opacity-50 grayscale",
              )}
            />
          </div>

          <div className="z-10 -mt-4">
            {blocked ? (
              <span className="inline-flex h-8 items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 text-[11px] font-semibold text-[var(--blocked)] shadow-sm">
                <Lock className="h-3 w-3" />
                Blocked
              </span>
            ) : group.my_member && group.status === "open" ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleAddDish(dish.id)}
                aria-label={`Add ${dish.name} to group order`}
                className="inline-flex h-8 min-w-[76px] items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 text-xs font-bold text-[var(--ink)] transition-colors hover:border-[var(--brand-cta)] hover:text-[var(--brand-cta)] disabled:opacity-50"
                style={{ boxShadow: "var(--shadow-card)" }}
              >
                {addingThis ? "..." : "ADD"}
              </button>
            ) : null}
          </div>
        </div>
      </article>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 pb-10">
      {/* Dark Blended Editorial Banner (matching Home banner) */}
      <section
        className="relative overflow-hidden rounded-3xl bg-[var(--ink)] text-white"
        style={{ boxShadow: "var(--shadow-float)" }}
      >
        {/* Right-side blended anime friends dinner illustration */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/group-dinner-banner.jpg"
            alt=""
            className="h-full w-full object-cover object-right opacity-45 md:opacity-95"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[var(--ink)] via-[var(--ink)]/70 to-transparent md:from-[var(--ink)] md:via-[var(--ink)]/45 md:to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[var(--ink)]/70 via-transparent to-[var(--ink)]/20" />
        </div>

        {/* Top-right status badge */}
        <span
          className={cn(
            "pointer-events-none absolute right-5 top-5 z-20 hidden items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.08em] shadow-lg sm:inline-flex",
            group.status === "locked"
              ? "bg-[var(--warning)] text-white"
              : group.status === "ordered"
                ? "bg-[var(--rating-green)] text-white"
                : "bg-[var(--brand)] text-white",
          )}
        >
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full bg-white",
              group.status === "open" && "animate-pulse",
            )}
          />
          {statusMeta.label}
        </span>

        {/* Banner Content */}
        <div className="relative z-10 flex flex-col justify-between gap-6 px-6 py-7 sm:px-9 sm:py-8 md:px-11">
          <div className="max-w-2xl space-y-3.5">
            {/* Eyebrow + Cuisine/City */}
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/5 px-3 py-1 font-medium text-white/90 backdrop-blur-sm">
                <Users className="h-3.5 w-3.5 text-[var(--brand)]" />
                Group order
              </span>
              <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/80">
                {group.restaurant.cuisine} · {group.restaurant.city}
              </span>
            </div>

            {/* Restaurant Title + Subtitle */}
            <div className="space-y-1.5">
              <h1 className="text-2xl font-extrabold leading-[1.15] tracking-tight text-white sm:text-3xl md:text-[34px]">
                {group.restaurant.name}
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-white/75 sm:text-[15px]">
                Host places and pays once — each friend&apos;s diet and allergies are checked individually.
              </p>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => void copyShareLink()}
                className={cn(
                  "inline-flex h-10 items-center gap-2 rounded-full px-6 text-xs font-bold transition-transform hover:scale-[1.02] sm:text-sm",
                  copied
                    ? "bg-[var(--success)] text-white"
                    : "bg-white text-[var(--ink)]",
                )}
              >
                {copied ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                {copied ? "Link copied!" : "Copy invite link"}
              </button>

              {group.my_member && group.status === "open" && (
                <button
                  type="button"
                  onClick={openPrefsModal}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-5 text-xs font-semibold text-white/95 backdrop-blur-sm transition-colors hover:border-white/50 hover:bg-white/20 sm:text-sm"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>Preferences</span>
                </button>
              )}

              {group.is_host && group.status !== "ordered" && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleToggleLock()}
                  className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/25 bg-white/5 px-5 text-xs font-semibold text-white/95 backdrop-blur-sm transition-colors hover:border-white/50 hover:bg-white/15 disabled:opacity-50 sm:text-sm"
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

          {/* Member avatar chips along the bottom */}
          <div className="flex flex-wrap items-center gap-2">
            {group.members.length === 0 ? (
              <span className="text-xs font-medium text-white/60">
                No friends joined yet
              </span>
            ) : (
              group.members.map((m) => (
                <span
                  key={m.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 py-0.5 pl-1 pr-2.5 text-xs font-medium text-white backdrop-blur-sm"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--brand)] text-[10px] font-bold text-white">
                    {initialsOf(m.display_name)}
                  </span>
                  <span>{m.display_name}</span>
                  {m.is_host && (
                    <span className="text-[10px] font-bold text-white/75">
                      Host
                    </span>
                  )}
                </span>
              ))
            )}
          </div>
        </div>
      </section>

      {group.status === "ordered" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--success)]/30 bg-[var(--success-tint)] px-5 py-4 text-sm font-medium text-[var(--success)]">
          <span>Order placed for everyone!</span>
          {group.is_host && group.order_id && (
            <Link
              href={`/orders/${group.order_id}`}
              className="rounded-full bg-[var(--success)] px-4 py-1.5 text-xs font-bold text-white"
            >
              Track order live
            </Link>
          )}
        </div>
      )}

      {conflictWarning.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--warning)]/30 bg-[var(--warning-tint)] px-4 py-3 text-xs font-medium text-[var(--warning)] sm:text-sm">
          <span>
            Heads up: your picks already contain{" "}
            <strong className="font-bold">{conflictWarning.join(", ")}</strong>, which conflicts with your updated group preferences. Remove them before checkout.
          </span>
          <button
            type="button"
            onClick={() => setConflictWarning([])}
            className="text-xs font-bold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-[var(--error)]/20 bg-[var(--error-tint)] px-4 py-3 text-sm font-medium text-[var(--error)]"
        >
          {error}
        </div>
      )}

      <div className="grid items-start gap-8 lg:grid-cols-[1fr_340px]">
        {/* Left: Guest Join Card OR Structured Menu */}
        <div className="min-w-0 space-y-6">
          {!group.my_member && group.status === "open" ? (
            <form
              onSubmit={handleJoin}
              className="space-y-5 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-6 sm:p-7"
              style={{ boxShadow: "var(--shadow-card)" }}
            >
              <div className="space-y-1">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--brand-tint)] text-[var(--brand-cta)]">
                  <Users className="h-5 w-5" />
                </div>
                <h2 className="pt-1 text-xl font-extrabold tracking-tight text-[var(--ink)]">
                  Join this group order
                </h2>
                <p className="text-sm text-[var(--ink-muted)]">
                  Your diet and allergies apply only to your own dishes — no account required.
                </p>
              </div>

              <label className="block space-y-1.5">
                <span className="text-sm font-semibold text-[var(--ink)]">
                  Your name
                </span>
                <input
                  type="text"
                  required
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="e.g. Rohan"
                  className="h-11 w-full rounded-xl border border-[var(--line)] bg-[var(--surface-page)] px-3.5 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                />
              </label>

              <div className="space-y-2">
                <span className="text-sm font-semibold text-[var(--ink)]">
                  Your diet
                </span>
                <div className="flex flex-wrap gap-2">
                  {DIET_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setGuestDiet(opt.value)}
                      className={cn(
                        "h-9 rounded-full border px-4 text-xs font-semibold transition-colors",
                        guestDiet === opt.value
                          ? "border-[var(--brand)] bg-[var(--brand-tint)] text-[var(--brand-cta)]"
                          : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--brand)]",
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <span className="text-sm font-semibold text-[var(--ink)]">
                  Allergens to avoid
                </span>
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
                          "h-9 rounded-full border px-3.5 text-xs font-semibold capitalize transition-colors",
                          active
                            ? "border-[var(--brand)] bg-[var(--brand-tint)] text-[var(--brand-cta)]"
                            : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink-muted)] hover:border-[var(--brand)]",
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
                className="h-11 w-full rounded-xl bg-[var(--brand-cta)] text-sm font-bold text-white transition-colors hover:bg-[var(--brand-hover)] disabled:opacity-50"
              >
                {busy ? "Joining..." : "Join and pick dishes"}
              </button>
            </form>
          ) : (
            <div className="space-y-6">
              {/* Active member safety badge + dish search */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                {group.my_member && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--success-tint)] px-3 py-1.5 text-xs font-medium text-[var(--rating-green)]">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Picking as{" "}
                      <strong className="font-bold">
                        {group.my_member.display_name}
                      </strong>{" "}
                      · <span className="capitalize">{group.my_member.diet}</span>
                      {group.my_member.allergens.length > 0
                        ? ` · Avoid ${group.my_member.allergens
                            .map((a) => a.replace("_", " "))
                            .join(", ")}`
                        : ""}
                      {groupBudget !== null ? ` · Max ₹${groupBudget}/dish` : ""}
                    </span>
                  </span>
                )}

                <div className="relative w-full sm:max-w-[240px]">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
                  <input
                    type="search"
                    value={menuQuery}
                    onChange={(e) => setMenuQuery(e.target.value)}
                    placeholder="Search dishes..."
                    aria-label="Search dishes in this group menu"
                    className="h-9 w-full rounded-full border border-[var(--line)] bg-[var(--surface)] pl-9 pr-3 text-xs text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--brand)] focus:outline-none"
                  />
                </div>
              </div>

              {group.status === "locked" && (
                <p className="rounded-2xl bg-[var(--warning-tint)] px-4 py-3 text-sm font-medium text-[var(--warning)]">
                  The host has locked this order. No more dishes can be added.
                </p>
              )}

              {/* Open / Eligible Dishes First */}
              <section className="space-y-3">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-extrabold tracking-tight text-[var(--ink)]">
                    Available for you
                  </h2>
                  <span className="rounded-full bg-[var(--surface-warm)] px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-[var(--ink-muted)]">
                    {openDishes.length}
                  </span>
                </div>

                {openDishes.length === 0 ? (
                  <p className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-5 py-8 text-center text-sm text-[var(--ink-muted)]">
                    No matching safe dishes found.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {openDishes.map((dish) => renderDishCard(dish))}
                  </div>
                )}
              </section>

              {/* Blocked Dishes Separated Cleanly at Bottom */}
              {blockedDishes.length > 0 && (
                <section className="space-y-3 border-t border-[var(--line)] pt-6">
                  <div className="flex items-center gap-2">
                    <h2 className="text-base font-bold text-[var(--ink-muted)]">
                      Blocked for your preferences
                    </h2>
                    <span className="rounded-full bg-[var(--blocked-tint)] px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-[var(--blocked)]">
                      {blockedDishes.length}
                    </span>
                  </div>
                  <div className="space-y-3">
                    {blockedDishes.map((dish) => renderDishCard(dish))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>

        {/* Right Sticky Summary Card */}
        <aside
          className="h-fit space-y-4 rounded-3xl border border-[var(--line)] bg-[var(--surface)] p-5 lg:sticky lg:top-24"
          style={{ boxShadow: "var(--shadow-card)" }}
        >
          <div className="flex items-center justify-between border-b border-[var(--line)] pb-3">
            <h2 className="text-base font-extrabold text-[var(--ink)]">
              Everyone&apos;s picks
            </h2>
            <span className="rounded-full bg-[var(--surface-warm)] px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-[var(--ink-muted)]">
              {group.item_count} {group.item_count === 1 ? "item" : "items"}
            </span>
          </div>

          {group.members.length === 0 || group.item_count === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-2xl bg-[var(--surface-warm)] px-4 py-8 text-center">
              <ShoppingBag className="h-5 w-5 text-[var(--ink-muted)]" />
              <p className="text-sm font-bold text-[var(--ink)]">
                Waiting for picks
              </p>
              <p className="text-xs text-[var(--ink-muted)]">
                Share the invite link so friends can add their safe dishes.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {group.members.map((m) => (
                <div
                  key={m.id}
                  className="space-y-2 rounded-2xl border border-[var(--line)] bg-[var(--surface-page)] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-bold text-[var(--ink)]">
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--brand-tint)] text-[10px] font-bold text-[var(--brand-cta)]">
                        {initialsOf(m.display_name)}
                      </span>
                      <span className="truncate">
                        {m.display_name} {m.is_host ? "(Host)" : ""}
                      </span>
                    </span>
                    <span className="rounded-full bg-[var(--surface)] px-2 py-0.5 text-[10px] font-semibold capitalize text-[var(--ink-muted)]">
                      {m.diet}
                    </span>
                  </div>

                  {m.items.length === 0 ? (
                    <p className="pl-8 text-xs text-[var(--ink-muted)]">
                      Still picking...
                    </p>
                  ) : (
                    <ul className="space-y-1.5 pl-8">
                      {m.items.map((it) => {
                        const canDelete =
                          group.status !== "ordered" &&
                          (group.is_host || group.my_member?.id === m.id);
                        return (
                          <li
                            key={it.id}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="truncate text-[var(--ink)]">
                              <span className="font-semibold tabular-nums">
                                {it.quantity}×
                              </span>{" "}
                              {it.dish_name}
                            </span>
                            <div className="flex shrink-0 items-center gap-1.5">
                              <span className="font-mono font-medium tabular-nums text-[var(--ink-muted)]">
                                {formatRupees(it.line_total)}
                              </span>
                              {canDelete && (
                                <button
                                  type="button"
                                  aria-label={`Remove ${it.dish_name}`}
                                  onClick={() => void handleRemoveItem(it.id)}
                                  className="text-[var(--ink-muted)] transition-colors hover:text-[var(--error)]"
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

          <div className="space-y-1 border-t border-[var(--line)] pt-3">
            <div className="flex items-center justify-between text-sm font-extrabold text-[var(--ink)]">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">
                {formatRupees(group.subtotal)}
              </span>
            </div>
            <p className="text-[11px] text-[var(--ink-muted)]">
              Delivery charge &amp; 5% GST calculated at checkout.
            </p>
          </div>

          {group.is_host && group.status !== "ordered" && (
            <button
              type="button"
              disabled={busy || group.item_count === 0}
              onClick={() => void handleCheckout()}
              className="h-11 w-full rounded-xl bg-[var(--brand-cta)] text-sm font-bold text-white transition-colors hover:bg-[var(--brand-hover)] disabled:bg-[var(--brand-disabled)]"
            >
              Place order for everyone
            </button>
          )}
        </aside>
      </div>

      {/* Redesigned 2-Pane Group Order Preferences Modal */}
      {prefsOpen && (() => {
        const baseProfile = profileDefaults ?? {
          diet: group.my_member?.diet ?? "veg",
          allergens: group.my_member?.allergens ?? [],
          budgetDefault: null,
        };
        const isMyProfileActive =
          prefDiet === baseProfile.diet &&
          prefAllergens.length === baseProfile.allergens.length &&
          prefAllergens.every((a) => baseProfile.allergens.includes(a)) &&
          (prefBudgetDraft.trim() || null) ===
            (baseProfile.budgetDefault !== null
              ? String(baseProfile.budgetDefault)
              : null);
        const isAllowAllActive =
          prefDiet === "nonveg" &&
          prefAllergens.length === 0 &&
          prefBudgetDraft.trim() === "";

        const prefTabs: { key: "diet" | "allergens" | "budget"; label: string; count: number }[] = [
          { key: "diet", label: "Food variety", count: prefDiet !== "nonveg" ? 1 : 0 },
          { key: "allergens", label: "Allergies", count: prefAllergens.length },
          { key: "budget", label: "Budget", count: prefBudgetDraft.trim() ? 1 : 0 },
        ];

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--ink)]/45 p-4 backdrop-blur-[2px]"
            onClick={() => setPrefsOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-labelledby="group-prefs-title"
          >
            <form
              onSubmit={handleSavePreferences}
              onClick={(e) => e.stopPropagation()}
              className="flex w-full max-w-[540px] flex-col overflow-hidden rounded-3xl bg-[var(--surface)]"
              style={{ boxShadow: "var(--shadow-float)" }}
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-[var(--line)] px-6 py-4">
                <div>
                  <h2
                    id="group-prefs-title"
                    className="text-xl font-extrabold tracking-tight text-[var(--ink)]"
                  >
                    Group Preferences
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Only for this group link — your profile stays unchanged.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPrefsOpen(false)}
                  aria-label="Close preferences"
                  className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-warm)] hover:text-[var(--ink)]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Quick Presets: My Profile & Any Item */}
              <div className="grid grid-cols-2 gap-2.5 border-b border-[var(--line)] bg-[var(--surface-page)] px-6 py-3.5">
                <button
                  type="button"
                  onClick={applyMyProfilePreset}
                  className={cn(
                    "flex items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-left transition-all",
                    isMyProfileActive
                      ? "border-[var(--brand)] bg-[var(--brand-tint)]"
                      : "border-[var(--line)] bg-[var(--surface)] hover:border-[var(--brand)]",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                      isMyProfileActive
                        ? "bg-[var(--brand-cta)] text-white"
                        : "bg-[var(--surface-warm)] text-[var(--ink-muted)]",
                    )}
                  >
                    <UserCheck className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-bold text-[var(--ink)] sm:text-sm">
                      My profile
                    </span>
                    <span className="block truncate text-[11px] capitalize text-[var(--ink-muted)]">
                      {baseProfile.diet}
                      {baseProfile.allergens.length > 0
                        ? ` · ${baseProfile.allergens.length} blocked`
                        : " · no blocks"}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={applyAllowAllPreset}
                  className={cn(
                    "flex items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-left transition-all",
                    isAllowAllActive
                      ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                      : "border-[var(--line)] bg-[var(--surface)] hover:border-[var(--ink)]",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                      isAllowAllActive
                        ? "bg-white/20 text-white"
                        : "bg-[var(--surface-warm)] text-[var(--ink-muted)]",
                    )}
                  >
                    <Sparkles className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span
                      className={cn(
                        "block truncate text-xs font-bold sm:text-sm",
                        isAllowAllActive ? "text-white" : "text-[var(--ink)]",
                      )}
                    >
                      Any item
                    </span>
                    <span
                      className={cn(
                        "block truncate text-[11px]",
                        isAllowAllActive ? "text-white/75" : "text-[var(--ink-muted)]",
                      )}
                    >
                      All dishes, no limits
                    </span>
                  </span>
                </button>
              </div>

              {/* 2-Pane Split Body (matching FilterModal) */}
              <div className="flex min-h-[250px] max-h-[50vh]">
                <nav
                  aria-label="Preference categories"
                  className="w-[155px] shrink-0 border-r border-[var(--line)] py-2 sm:w-[175px]"
                >
                  {prefTabs.map((item) => {
                    const active = prefsTab === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setPrefsTab(item.key)}
                        className={cn(
                          "relative flex w-full items-center justify-between px-4 py-3.5 text-left text-sm transition-colors",
                          active
                            ? "bg-[var(--surface-page)] font-bold text-[var(--ink)]"
                            : "font-medium text-[var(--ink-muted)] hover:bg-[var(--surface-page)]/60 hover:text-[var(--ink)]",
                        )}
                      >
                        {active && (
                          <span
                            aria-hidden="true"
                            className="absolute inset-y-1.5 left-0 w-1 rounded-r-full bg-[var(--brand)]"
                          />
                        )}
                        <span className="truncate">{item.label}</span>
                        {item.count > 0 && (
                          <span className="ml-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--brand-tint)] px-1.5 text-[11px] font-bold text-[var(--brand-cta)]">
                            {item.count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>

                <div className="flex-1 overflow-y-auto px-5 py-4 sm:px-6">
                  {prefsTab === "diet" && (
                    <div className="space-y-1">
                      <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                        Allowed food variety
                      </p>
                      {DIET_OPTIONS.map((opt) => {
                        const selected = prefDiet === opt.value;
                        const vegType =
                          opt.value === "eggetarian"
                            ? "egg"
                            : opt.value === "nonveg"
                              ? "nonveg"
                              : "veg";
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setPrefDiet(opt.value)}
                            className="flex w-full items-center justify-between rounded-xl px-2 py-2.5 text-left text-sm transition-colors hover:bg-[var(--surface-page)]"
                          >
                            <span className="inline-flex items-center gap-3">
                              <span
                                className={cn(
                                  "flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border-2",
                                  selected
                                    ? "border-[var(--brand)]"
                                    : "border-[var(--ink-muted)]/50",
                                )}
                              >
                                {selected && (
                                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--brand)]" />
                                )}
                              </span>
                              <span
                                className={cn(
                                  selected
                                    ? "font-bold text-[var(--ink)]"
                                    : "text-[var(--ink-muted)]",
                                )}
                              >
                                {opt.label}
                              </span>
                            </span>
                            <VegMark type={vegType} />
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {prefsTab === "allergens" && (
                    <div className="space-y-1">
                      <div className="mb-2.5 flex items-center justify-between gap-2">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                          Block allergens
                        </p>
                        {prefAllergens.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setPrefAllergens([])}
                            className="text-[11px] font-bold text-[var(--brand-cta)] hover:underline"
                          >
                            Allow all
                          </button>
                        )}
                      </div>
                      {ALLERGEN_OPTIONS.map((a) => {
                        const blocked = prefAllergens.includes(a);
                        return (
                          <button
                            key={a}
                            type="button"
                            onClick={() =>
                              setPrefAllergens((prev) =>
                                blocked
                                  ? prev.filter((x) => x !== a)
                                  : [...prev, a],
                              )
                            }
                            className="flex w-full items-center justify-between rounded-xl px-2 py-2 text-left text-sm transition-colors hover:bg-[var(--surface-page)]"
                          >
                            <span className="inline-flex items-center gap-3">
                              <span
                                className={cn(
                                  "flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border-2 transition-colors",
                                  blocked
                                    ? "border-red-600 bg-red-600 text-white"
                                    : "border-[var(--ink-muted)]/50 bg-[var(--surface)]",
                                )}
                              >
                                {blocked && <Check className="h-3 w-3 stroke-[3]" />}
                              </span>
                              <span
                                className={cn(
                                  "capitalize",
                                  blocked
                                    ? "font-bold text-[var(--ink)]"
                                    : "text-[var(--ink-muted)]",
                                )}
                              >
                                {a.replace("_", " ")}
                              </span>
                            </span>
                            {blocked && (
                              <span className="rounded-full bg-[var(--error-tint)] px-2 py-0.5 text-[10px] font-bold text-red-700">
                                Blocked
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {prefsTab === "budget" && (
                    <div className="space-y-3">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                        Max price per dish
                      </p>
                      <div className="space-y-1">
                        {[
                          { label: "No limit", val: "" },
                          { label: "Under ₹200", val: "200" },
                          { label: "Under ₹300", val: "300" },
                          { label: "Under ₹500", val: "500" },
                        ].map((opt) => {
                          const selected = prefBudgetDraft === opt.val;
                          return (
                            <button
                              key={opt.label}
                              type="button"
                              onClick={() => setPrefBudgetDraft(opt.val)}
                              className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left text-sm transition-colors hover:bg-[var(--surface-page)]"
                            >
                              <span
                                className={cn(
                                  "flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border-2",
                                  selected
                                    ? "border-[var(--brand)]"
                                    : "border-[var(--ink-muted)]/50",
                                )}
                              >
                                {selected && (
                                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--brand)]" />
                                )}
                              </span>
                              <span
                                className={cn(
                                  selected
                                    ? "font-bold text-[var(--ink)]"
                                    : "text-[var(--ink-muted)]",
                                )}
                              >
                                {opt.label}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <input
                        type="number"
                        min={1}
                        step={10}
                        inputMode="numeric"
                        value={prefBudgetDraft}
                        onChange={(e) => setPrefBudgetDraft(e.target.value)}
                        placeholder="Custom ₹ max per dish"
                        className="h-10 w-full rounded-xl border border-[var(--line)] bg-[var(--surface-page)] px-3 text-sm text-[var(--ink)] focus:border-[var(--brand)] focus:outline-none"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between gap-3 border-t border-[var(--line)] bg-[var(--surface)] px-6 py-4">
                <button
                  type="button"
                  onClick={applyMyProfilePreset}
                  className="text-sm font-bold text-[var(--brand-cta)] transition-colors hover:text-[var(--brand-hover)]"
                >
                  Reset to profile
                </button>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setPrefsOpen(false)}
                    className="h-10 rounded-xl border border-[var(--line)] px-4 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--surface-warm)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={prefsSaving}
                    className="inline-flex h-10 min-w-[120px] items-center justify-center rounded-xl bg-[var(--brand-cta)] px-5 text-sm font-bold text-white transition-colors hover:bg-[var(--brand-hover)] disabled:opacity-50"
                  >
                    {prefsSaving ? "Saving..." : "Save"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        );
      })()}
    </div>
  );
}
