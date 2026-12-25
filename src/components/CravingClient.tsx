"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck, Timer } from "lucide-react";
import {
  FilterModal,
  type FilterSortMode,
  type FilterState,
  type VegFilterMode,
} from "./FilterModal";
import { RestaurantFilterBar } from "./RestaurantFilterBar";
import { PriceCoin } from "./primitives";
import type { ApiHiddenCounts, ApiRestaurantCard } from "./types";
import { assignUniqueRestaurantImages, type CravingTile } from "@/lib/food-images";
import { formatMinutes } from "@/lib/format";
import { cn } from "@/lib/utils";

export function CravingClient({
  craving,
  city,
  profileDiet,
  restaurants,
  hidden,
}: {
  craving: CravingTile;
  city: string;
  profileDiet: string;
  restaurants: ApiRestaurantCard[];
  hidden: ApiHiddenCounts;
}) {
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortBy, setSortBy] = useState<FilterSortMode>("relevance");
  const [vegMode, setVegMode] = useState<VegFilterMode>("all");
  const [maxEta, setMaxEta] = useState<number | null>(null);
  const [minRating, setMinRating] = useState<number | null>(null);
  const [budgetBand, setBudgetBand] = useState<number | null>(null);
  const [showClosed, setShowClosed] = useState(false);

  const hasClosed = useMemo(
    () => restaurants.some((r) => !r.is_open),
    [restaurants],
  );

  const filtered = useMemo(() => {
    const list = restaurants.filter((r) => {
      if (!showClosed && !r.is_open) return false;
      if (minRating !== null && r.rating < minRating) return false;
      if (maxEta !== null && r.eta_minutes > maxEta) return false;
      if (budgetBand !== null && r.price_band !== budgetBand) return false;
      if (vegMode === "veg") {
        if (
          r.matching_dishes.length === 0 ||
          !r.matching_dishes.every((d) => d.veg_type === "veg")
        ) {
          return false;
        }
      } else if (vegMode === "nonveg") {
        if (!r.matching_dishes.some((d) => d.veg_type === "nonveg")) {
          return false;
        }
      }
      return true;
    });

    const sorted = [...list];
    if (sortBy === "rating") sorted.sort((a, b) => b.rating - a.rating);
    else if (sortBy === "eta") sorted.sort((a, b) => a.eta_minutes - b.eta_minutes);
    else if (sortBy === "price_asc") sorted.sort((a, b) => a.price_band - b.price_band);
    else if (sortBy === "price_desc") sorted.sort((a, b) => b.price_band - a.price_band);
    return sorted;
  }, [restaurants, showClosed, minRating, maxEta, budgetBand, vegMode, sortBy]);

  const cardImages = useMemo(
    () => assignUniqueRestaurantImages(filtered),
    [filtered],
  );

  const activeFilterCount =
    (minRating !== null ? 1 : 0) +
    (maxEta !== null ? 1 : 0) +
    (budgetBand !== null ? 1 : 0) +
    (vegMode !== "all" ? 1 : 0) +
    (showClosed ? 1 : 0);

  const hiddenSafety = hidden.by_allergen + hidden.by_diet;

  const currentFilterState: FilterState = {
    sortBy,
    vegMode,
    maxEta,
    minRating,
    budgetBand,
    cuisines: [craving.cuisine],
    showClosed,
  };

  function clearAll() {
    setSortBy("relevance");
    setVegMode("all");
    setMaxEta(null);
    setMinRating(null);
    setBudgetBand(null);
    setShowClosed(false);
  }

  return (
    <div className="space-y-8 pb-10">
      {/* Back link */}
      <div>
        <Link
          href="/home"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)] transition-colors hover:text-[var(--brand-cta)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Home
        </Link>
      </div>

      {/* Title + Tagline */}
      <header className="space-y-2">
        <h1 className="text-4xl font-bold tracking-tight text-[var(--ink)]">
          {craving.label}
        </h1>
        <p className="max-w-2xl text-base text-[var(--ink-muted)]">
          {craving.tagline}
        </p>
      </header>

      {/* Unified Filter Bar (matching Home: Filter + Sort by + Veg/Non-Veg toggles) */}
      <RestaurantFilterBar
        activeFilterCount={activeFilterCount}
        sortBy={sortBy}
        vegMode={vegMode}
        profileDiet={profileDiet}
        onOpenFilters={() => setFilterOpen(true)}
        onChangeSort={setSortBy}
        onChangeVegMode={setVegMode}
      />

      {/* Section Heading + Safety Summary */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-2xl font-extrabold tracking-tight text-[var(--ink)] sm:text-[26px]">
            Restaurants to explore
          </h2>
          <span className="rounded-full bg-[var(--surface-warm)] px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-[var(--ink-muted)]">
            {filtered.length} {filtered.length === 1 ? "place" : "places"}
          </span>
        </div>

        {hiddenSafety > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--success-tint)] px-3 py-1 text-xs font-medium text-[var(--rating-green)]">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span>
              {hidden.by_allergen > 0
                ? `${hidden.by_allergen} allergen`
                : ""}
              {hidden.by_allergen > 0 && hidden.by_diet > 0 ? " · " : ""}
              {hidden.by_diet > 0
                ? `${hidden.by_diet} diet`
                : ""}{" "}
              {hiddenSafety === 1 ? "dish hidden" : "dishes hidden"}
            </span>
          </span>
        )}
      </div>

      {/* 4-Column Clean Photo Grid with Floating Hover Frame */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-6 py-14 text-center">
          <p className="text-base font-semibold text-[var(--ink)]">
            No {craving.label.toLowerCase()} spots match these filters in {city}.
          </p>
          <button
            type="button"
            onClick={clearAll}
            className="mt-4 inline-flex h-10 items-center justify-center rounded-xl bg-[var(--brand-cta)] px-5 text-sm font-semibold text-white"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {filtered.map((r) => (
            <Link
              key={r.id}
              href={`/restaurants/${r.id}`}
              className="group relative z-0 -m-2.5 block space-y-2.5 rounded-2xl border border-transparent p-2.5 transition-all duration-200 hover:z-10 hover:border-[var(--line)] hover:bg-[var(--surface)] hover:shadow-[var(--shadow-float)]"
            >
              <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[var(--surface-warm)]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={cardImages.get(r.id) ?? craving.image}
                  alt={r.name}
                  className={cn(
                    "h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]",
                    !r.is_open && "opacity-55 grayscale",
                  )}
                />
                {!r.is_open && (
                  <span className="absolute left-3 top-3 rounded-full bg-[var(--warning-tint)] px-2.5 py-0.5 text-xs font-semibold text-[var(--warning)]">
                    Closed now
                  </span>
                )}
              </div>

              <div className="flex items-start justify-between gap-2 px-0.5 pt-0.5">
                <div className="min-w-0 space-y-1">
                  <h3 className="truncate text-[15px] font-bold text-[var(--ink)] group-hover:text-[var(--brand-cta)]">
                    {r.name}
                  </h3>
                  <p className="truncate text-xs text-[var(--ink-muted)]">
                    {r.cuisine} · {r.city}
                  </p>
                  <div className="pt-0.5 text-[11px]">
                    <PriceCoin band={r.price_band} size="xs" />
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1.5">
                  <span className="inline-flex items-center rounded-full bg-[var(--rating-green)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-white">
                    {r.rating.toFixed(1)} ★
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium tabular-nums text-[var(--ink-muted)]">
                    <Timer className="h-3.5 w-3.5 text-[var(--ink-muted)]" />
                    {formatMinutes(r.eta_minutes)}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* 2-Pane Filter Dialog (matching Home) */}
      <FilterModal
        open={filterOpen}
        value={currentFilterState}
        availableCuisines={[craving.cuisine]}
        hasClosedRestaurants={hasClosed}
        profileDiet={profileDiet}
        onClose={() => setFilterOpen(false)}
        onApply={(next) => {
          setSortBy(next.sortBy);
          setVegMode(next.vegMode);
          setMaxEta(next.maxEta);
          setMinRating(next.minRating);
          setBudgetBand(next.budgetBand);
          setShowClosed(next.showClosed);
        }}
      />
    </div>
  );
}
