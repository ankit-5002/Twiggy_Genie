"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, Search, Star, Users } from "lucide-react";
import { useCart } from "./CartContext";
import { DishRow } from "./Cards";
import { CoverBlock, Modal } from "./primitives";
import type { ApiMenuResponse } from "./types";
import { formatMinutes, getPriceBandText } from "@/lib/format";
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

  return (
    <div className="space-y-5">
      <Link
        href="/home"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--ink-muted)] hover:text-[var(--brand)]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to restaurants
      </Link>

      {/* Restaurant Header */}
      <div className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
        <CoverBlock
          id={menu.restaurant.id}
          cuisine={menu.restaurant.cuisine}
          muted={!menu.restaurant.is_open}
          className="max-h-56 rounded-none"
        />
        <div className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-[var(--ink)]">
                {menu.restaurant.name}
              </h1>
              <p className="mt-1 text-sm text-[var(--ink-muted)]">
                {menu.restaurant.cuisine} · {menu.restaurant.city} ·{" "}
                {menu.restaurant.open_hours}
              </p>
              {/* Flagged descriptions are omitted silently per App Flow */}
              {!menu.restaurant.description.flagged &&
                menu.restaurant.description.text && (
                  <p className="mt-2 text-sm text-[var(--ink-muted)]">
                    {menu.restaurant.description.text}
                  </p>
                )}
            </div>
            <div className="flex items-center gap-3 text-sm">
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-warm)] px-3 py-1 font-semibold text-[var(--ink)]">
                <Star className="h-3.5 w-3.5 fill-[var(--egg)] text-[var(--egg)]" />
                {menu.restaurant.rating.toFixed(1)}
              </span>
              <span className="text-[var(--ink-muted)]">
                {getPriceBandText(menu.restaurant.price_band)}
              </span>
              {fastestEta > 0 && (
                <span className="text-[var(--ink-muted)]">
                  {formatMinutes(fastestEta)}
                </span>
              )}
              {menu.restaurant.is_open && (
                <button
                  type="button"
                  disabled={startingGroup}
                  onClick={() => void handleStartGroup()}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand)] disabled:opacity-50"
                >
                  <Users className="h-3.5 w-3.5" />
                  {startingGroup ? "Starting..." : "Start group order"}
                </button>
              )}
            </div>
          </div>
          {groupError && (
            <p className="mt-2 text-xs text-[var(--error)]" role="alert">
              {groupError}
            </p>
          )}

          {menu.hidden_count > 0 && (
            <p className="mt-3 text-xs font-medium text-[var(--ink-muted)]">
              {menu.hidden_count}{" "}
              {menu.hidden_count === 1 ? "dish is" : "dishes are"} blocked below
              for your diet or allergens.
            </p>
          )}
        </div>
      </div>

      {/* Closed Banner (warning tint per Design Brief) */}
      {!menu.restaurant.is_open && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-2xl bg-[var(--warning-tint)] px-4 py-3 text-sm font-medium text-[var(--warning)]"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>Closed now. You can browse but not order.</span>
        </div>
      )}

      {/* Search in menu */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search dishes in this menu"
          aria-label="Search dishes in this menu"
          className="h-11 w-full rounded-[10px] border border-[var(--line)] bg-[var(--surface)] pl-10 pr-4 text-sm text-[var(--ink)]"
        />
      </div>

      {/* Category Tabs */}
      <div className="no-scrollbar sticky top-14 z-20 -mx-4 flex gap-2 overflow-x-auto border-b border-[var(--line)] bg-[var(--surface)] px-4 py-2.5 md:mx-0 md:px-0 lg:top-16">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setActiveCat(cat)}
            className={cn(
              "inline-flex h-10 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors",
              activeCat === cat
                ? "border-[var(--brand)] bg-[var(--brand-tint)] text-[var(--brand)]"
                : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]",
            )}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Grouped Dish List */}
      {grouped.length === 0 ? (
        <p className="rounded-2xl bg-[var(--surface-warm)] py-10 text-center text-sm text-[var(--ink-muted)]">
          No dishes match.
        </p>
      ) : (
        <div className="space-y-6">
          {grouped.map(([category, items]) => (
            <section key={category}>
              <h2 className="mb-2 text-lg font-semibold text-[var(--ink)]">
                {category}
              </h2>
              <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4">
                {items.map((dish) => (
                  <DishRow
                    key={dish.id}
                    dish={dish}
                    restaurantId={menu.restaurant.id}
                    restaurantOpen={menu.restaurant.is_open}
                    quantityInCart={qtyByDish.get(dish.id) ?? 0}
                    busy={busyDishId === dish.id}
                    onAdd={(id) => void handleAdd(id)}
                    onUpdateQty={(id, qty) => void setQuantity(id, qty)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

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
            className="h-11 rounded-[10px] bg-[var(--brand)] px-4 text-sm font-semibold text-white hover:bg-[var(--brand-hover)]"
          >
            Start new cart
          </button>
        </div>
      </Modal>
    </div>
  );
}
