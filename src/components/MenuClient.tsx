"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Lock,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  Timer,
  Users,
} from "lucide-react";
import { useCart } from "./CartContext";
import { CartPanel } from "./Cards";
import { Modal, PriceCoin, QuantityStepper, SpiceDots, VegMark } from "./primitives";
import type { ApiMenuResponse } from "./types";
import {
  assignUniqueDishImages,
  getCuisineImage,
  getDishImage,
} from "@/lib/food-images";
import { formatMinutes, formatRupees } from "@/lib/format";
import { cn } from "@/lib/utils";

export function MenuClient({ menu }: { menu: ApiMenuResponse }) {
  const router = useRouter();
  const { cart, busyDishId, addDish, setQuantity } = useCart();
  const [startingGroup, setStartingGroup] = useState(false);
  const [groupError, setGroupError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [activeCat, setActiveCat] = useState<string>("All");
  const [mismatch, setMismatch] = useState<{
    dishId: string;
    currentName: string;
  } | null>(null);

  const qtyByDish = useMemo(() => {
    const map = new Map<string, number>();
    for (const line of cart?.lines ?? []) {
      map.set(line.dish_id, line.quantity);
    }
    return map;
  }, [cart]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const d of menu.dishes) set.add(d.category);
    return ["All", ...set];
  }, [menu.dishes]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menu.dishes.filter((d) => {
      if (activeCat !== "All" && d.category !== activeCat) return false;
      if (q && !d.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [menu.dishes, activeCat, search]);

  const grouped = useMemo(() => {
    const map = new Map<string, typeof filtered>();
    for (const d of filtered) {
      const list = map.get(d.category) ?? [];
      list.push(d);
      map.set(d.category, list);
    }
    return [...map.entries()];
  }, [filtered]);

  // Real Genie pairing suggestion: highest-rated eligible dish not yet in cart
  const eligibleDishes = useMemo(
    () => menu.dishes.filter((d) => d.eligible !== false),
    [menu.dishes],
  );
  const pairingDish = useMemo(() => {
    const sorted = eligibleDishes.slice().sort((a, b) => b.rating - a.rating);
    return sorted.find((d) => !qtyByDish.has(d.id)) ?? sorted[0] ?? null;
  }, [eligibleDishes, qtyByDish]);

  const allPureVeg =
    eligibleDishes.length > 0 &&
    menu.dishes.every((d) => d.veg_type === "veg");

  const itemCount = cart?.lines.reduce((sum, l) => sum + l.quantity, 0) ?? 0;

  async function handleAdd(dishId: string) {
    const res = await addDish(dishId, 1, false);
    if (res.mismatch) {
      setMismatch({ dishId, currentName: res.mismatch.currentName });
    }
  }

  async function handleStartGroup() {
    setStartingGroup(true);
    setGroupError(null);
    try {
      const res = await fetch("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ restaurant_id: menu.restaurant.id }),
      });
      const data = (await res.json()) as {
        share_path?: string;
        error?: { message?: string };
      };
      if (!res.ok || !data.share_path) {
        setGroupError(data.error?.message ?? "Could not start a group order.");
        return;
      }
      router.push(data.share_path);
    } catch {
      setGroupError("Could not start a group order.");
    } finally {
      setStartingGroup(false);
    }
  }

  const fastestEta =
    menu.dishes.length > 0
      ? Math.min(...menu.dishes.map((d) => d.eta_minutes))
      : 0;

  const heroImage = getCuisineImage(menu.restaurant.cuisine, menu.restaurant.id);

  // Map every dish truthfully to the photo matching its actual dish name
  const dishImages = useMemo(
    () => assignUniqueDishImages(menu.dishes),
    [menu.dishes],
  );

  return (
    <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
      {/* Left 8 Columns: Back, Split Hero Card, Search, Category Pills, Dish Cards */}
      <div className="space-y-6 lg:col-span-8">
        <div>
          <Link
            href="/home"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)] transition-colors hover:text-[var(--brand-cta)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to restaurants
          </Link>
        </div>

        {/* Split Editorial Restaurant Hero Card */}
        <section
          aria-labelledby="restaurant-title"
          className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]"
          style={{ boxShadow: "var(--shadow-card)" }}
        >
          <div className="grid grid-cols-1 items-stretch md:grid-cols-12">
            <div className="aspect-video bg-[var(--surface-warm)] md:col-span-5 md:aspect-auto">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={heroImage}
                alt={menu.restaurant.name}
                className={cn(
                  "h-full w-full object-cover",
                  !menu.restaurant.is_open && "opacity-55 grayscale",
                )}
              />
            </div>

            <div className="flex flex-col justify-between gap-4 p-5 md:col-span-7">
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-3">
                  <h1
                    id="restaurant-title"
                    className="text-2xl font-bold tracking-tight text-[var(--ink)]"
                  >
                    {menu.restaurant.name}
                  </h1>
                  <span className="inline-flex shrink-0 items-center rounded-full bg-[var(--rating-green)] px-2.5 py-1 text-xs font-bold tabular-nums text-white">
                    {menu.restaurant.rating.toFixed(1)} ★
                  </span>
                </div>

                <p className="text-xs font-semibold text-[var(--brand-cta)]">
                  {menu.restaurant.cuisine} · {menu.restaurant.city} ·{" "}
                  {menu.restaurant.open_hours}
                </p>

                {/* Flagged descriptions are omitted silently per App Flow / Guardrails */}
                {!menu.restaurant.description.flagged &&
                  menu.restaurant.description.text && (
                    <p className="text-sm leading-relaxed text-[var(--ink-muted)]">
                      {menu.restaurant.description.text}
                    </p>
                  )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-3">
                <div className="flex flex-wrap items-center gap-2.5 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-mono font-medium tabular-nums text-[var(--ink)]">
                    {fastestEta > 0 && (
                      <>
                        <Timer className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
                        <span>{formatMinutes(fastestEta)}</span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <PriceCoin band={menu.restaurant.price_band} size="xs" />
                  </span>
                  <span
                    className={cn(
                      "font-semibold",
                      menu.restaurant.is_open
                        ? "text-[var(--rating-green)]"
                        : "text-[var(--warning)]",
                    )}
                  >
                    {menu.restaurant.is_open ? "Open now" : "Closed now"}
                  </span>
                </div>

                {menu.restaurant.is_open && (
                  <button
                    type="button"
                    disabled={startingGroup}
                    onClick={() => void handleStartGroup()}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface-warm)] px-3.5 text-xs font-semibold text-[var(--ink)] transition-colors hover:border-[var(--brand)] disabled:opacity-50"
                  >
                    <Users className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
                    {startingGroup ? "Starting..." : "Start group order"}
                  </button>
                )}
              </div>
            </div>
          </div>

          {groupError && (
            <p
              className="border-t border-[var(--line)] bg-[var(--error-tint)] px-5 py-2 text-xs text-[var(--error)]"
              role="alert"
            >
              {groupError}
            </p>
          )}
        </section>

        {/* Closed Banner */}
        {!menu.restaurant.is_open && (
          <div
            role="status"
            className="flex items-center gap-2.5 rounded-2xl bg-[var(--warning-tint)] px-4 py-3 text-sm font-medium text-[var(--warning)]"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>Closed now. You can browse but not order.</span>
          </div>
        )}

        {/* Menu Search + Category Filter Pills */}
        <section aria-label="Menu filters" className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search dishes in this menu"
              aria-label="Search dishes in this menu"
              className="h-11 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] pl-10 pr-4 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
            />
          </div>

          <div className="no-scrollbar flex flex-wrap items-center gap-2">
            {categories.map((cat) => {
              const active = activeCat === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCat(cat)}
                  aria-pressed={active}
                  className={cn(
                    "inline-flex h-9 shrink-0 items-center rounded-full border px-4 text-xs font-semibold transition-colors",
                    active
                      ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                      : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--brand)]",
                  )}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {menu.hidden_count > 0 && (
            <p className="text-xs font-medium text-[var(--ink-muted)]">
              {menu.hidden_count}{" "}
              {menu.hidden_count === 1 ? "dish is" : "dishes are"} blocked below
              for your diet or allergens.
            </p>
          )}
        </section>

        {/* Grouped Editorial Dish Cards */}
        {grouped.length === 0 ? (
          <p className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] py-12 text-center text-sm text-[var(--ink-muted)]">
            No dishes match your search.
          </p>
        ) : (
          <div className="space-y-7">
            {grouped.map(([category, items]) => (
              <section key={category} className="space-y-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-lg font-bold tracking-tight text-[var(--ink)]">
                    {category} ({items.length})
                  </h2>
                  {allPureVeg && (
                    <span className="text-xs font-semibold text-[var(--rating-green)]">
                      100% Pure Veg
                    </span>
                  )}
                </div>

                <div className="space-y-3">
                  {items.map((dish) => {
                    const blocked = dish.eligible === false;
                    const reasons = dish.blocked_reasons ?? [];
                    const qty = qtyByDish.get(dish.id) ?? 0;
                    const isBestseller = !blocked && dish.rating >= 4.4;

                    return (
                      <article
                        key={dish.id}
                        className={cn(
                          "flex items-center justify-between gap-5 rounded-2xl border p-4 sm:p-5 transition-shadow",
                          blocked
                            ? "border-[var(--line)] bg-[var(--blocked-tint)] opacity-90"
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
                            {dish.variant && (
                              <span className="rounded-full border border-[var(--line)] bg-[var(--surface-warm)] px-2 py-0.5 text-[10px] font-semibold text-[var(--ink-muted)]">
                                {dish.variant}
                              </span>
                            )}
                          </div>

                          {/* Row 2: Dish name + Price */}
                          <div className="space-y-0.5">
                            <h3 className="text-[17px] font-bold leading-snug text-[var(--ink)]">
                              {dish.base_name}
                            </h3>
                            <p className="font-mono text-base font-bold tabular-nums text-[var(--ink)]">
                              {formatRupees(dish.price)}
                            </p>
                          </div>

                          {/* Row 3: Rating · ETA · Spice */}
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-tint)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-[var(--rating-green)]">
                              <Star className="h-3 w-3 fill-current" />
                              {dish.rating.toFixed(1)}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-warm)] px-2 py-0.5 text-[11px] font-medium tabular-nums text-[var(--ink-muted)]">
                              <Timer className="h-3 w-3 shrink-0" />
                              <span>{formatMinutes(dish.eta_minutes)}</span>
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

                          {/* Row 4: Allergens or Blocked reason */}
                          {dish.allergens.length > 0 && !blocked && (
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

                          {blocked && reasons.length > 0 && (
                            <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--blocked)]">
                              <Lock className="h-3 w-3 shrink-0" />
                              <span>{reasons.join(", ")}</span>
                            </div>
                          )}
                        </div>

                        {/* Dish Image + Floating ADD Button */}
                        <div className="flex shrink-0 flex-col items-center">
                          <div className="h-24 w-24 overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface-warm)] sm:h-28 sm:w-28">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={dishImages.get(dish.id) ?? getDishImage(dish.base_name, dish.id)}
                              alt={dish.base_name}
                              className={cn(
                                "h-full w-full object-cover",
                                (blocked || !menu.restaurant.is_open) && "opacity-50 grayscale",
                              )}
                            />
                          </div>

                          <div className="-mt-4 z-10">
                            {blocked ? (
                              <span className="inline-flex h-8 items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 text-[11px] font-semibold text-[var(--blocked)] shadow-sm">
                                <Lock className="h-3 w-3" />
                                Blocked
                              </span>
                            ) : qty > 0 ? (
                              <QuantityStepper
                                quantity={qty}
                                disabled={busyDishId === dish.id || !menu.restaurant.is_open}
                                itemName={dish.name}
                                onDecrement={() => void setQuantity(dish.id, qty - 1)}
                                onIncrement={() => void setQuantity(dish.id, qty + 1)}
                              />
                            ) : (
                              <button
                                type="button"
                                disabled={busyDishId === dish.id || !menu.restaurant.is_open}
                                onClick={() => void handleAdd(dish.id)}
                                aria-label={`Add ${dish.name} to cart`}
                                className="inline-flex h-8 min-w-[76px] items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 text-xs font-bold text-[var(--ink)] transition-colors hover:border-[var(--brand-cta)] hover:text-[var(--brand-cta)] disabled:cursor-not-allowed disabled:opacity-50"
                                style={{ boxShadow: "var(--shadow-card)" }}
                              >
                                {busyDishId === dish.id ? "..." : "ADD"}
                              </button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      {/* Right 4 Columns: Sticky Cart Panel + Genie Pairing Card */}
      <aside className="hidden space-y-5 lg:sticky lg:top-24 lg:col-span-4 lg:block">
        <section
          aria-labelledby="menu-cart-heading"
          className="space-y-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5"
        >
          <div className="flex items-center justify-between border-b border-[var(--line)] pb-3">
            <h2
              id="menu-cart-heading"
              className="text-base font-bold text-[var(--ink)]"
            >
              Your cart
            </h2>
            <span className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
              {itemCount} {itemCount === 1 ? "item" : "items"}
            </span>
          </div>

          {!cart || cart.lines.length === 0 ? (
            <div className="flex flex-col items-center gap-2.5 rounded-xl bg-[var(--surface-warm)] px-4 py-8 text-center">
              <ShoppingBag className="h-6 w-6 text-[var(--ink-muted)]" />
              <p className="text-sm font-bold text-[var(--ink)]">
                Your cart is empty
              </p>
              <p className="text-xs text-[var(--ink-muted)]">
                Tap ADD on any dish from {menu.restaurant.name} to build your order.
              </p>
              <Link
                href="/home"
                className="mt-1 inline-flex h-9 items-center rounded-lg bg-[var(--brand-cta)] px-4 text-xs font-bold text-white hover:bg-[var(--brand-hover)]"
              >
                Browse restaurants
              </Link>
            </div>
          ) : (
            <CartPanel
              cart={cart}
              busyDishId={busyDishId}
              showHeading={false}
              onUpdateQty={(dishId, qty) => {
                void setQuantity(dishId, qty);
              }}
            />
          )}
        </section>

        {/* Genie Pairing Card */}
        {pairingDish && menu.restaurant.is_open && (
          <section
            aria-labelledby="genie-pairing-heading"
            className="space-y-2.5 rounded-2xl border border-[var(--line)] bg-[var(--surface-warm)] p-5"
          >
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[var(--brand-cta)]">
              <Sparkles className="h-3.5 w-3.5" />
              GENIE PAIRING
            </div>
            <h2
              id="genie-pairing-heading"
              className="text-base font-bold text-[var(--ink)]"
            >
              Complete your meal
            </h2>
            <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
              Top-rated safe pick from {menu.restaurant.name}:{" "}
              <strong className="text-[var(--ink)]">{pairingDish.name}</strong> (
              {formatRupees(pairingDish.price)}).
            </p>
            <button
              type="button"
              disabled={busyDishId === pairingDish.id}
              onClick={() => void handleAdd(pairingDish.id)}
              className="inline-flex h-9 items-center rounded-full bg-[var(--brand-tint)] px-3.5 text-xs font-bold text-[var(--brand-cta)] transition-colors hover:bg-[var(--brand-cta)] hover:text-white disabled:opacity-50"
            >
              + Add {pairingDish.base_name} ({formatRupees(pairingDish.price)})
            </button>
          </section>
        )}
      </aside>

      {/* Restaurant Mismatch Confirm Modal */}
      <Modal
        open={Boolean(mismatch)}
        title="Start a new cart?"
        onClose={() => setMismatch(null)}
      >
        <p className="text-sm text-[var(--ink-muted)]">
          Your cart from{" "}
          <strong className="text-[var(--ink)]">{mismatch?.currentName}</strong>{" "}
          will be cleared.
        </p>
        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => setMismatch(null)}
            className="h-11 rounded-[10px] border border-[var(--line)] px-4 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--surface-warm)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={async () => {
              if (!mismatch) return;
              const id = mismatch.dishId;
              setMismatch(null);
              await addDish(id, 1, true);
            }}
            className="h-11 rounded-[10px] bg-[var(--brand-cta)] px-4 text-sm font-semibold text-white hover:bg-[var(--brand-hover)]"
          >
            Start new cart
          </button>
        </div>
      </Modal>
    </div>
  );
}
