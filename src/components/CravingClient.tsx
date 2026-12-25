"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronDown, SlidersHorizontal, Star } from "lucide-react";
import type { ApiHiddenCounts, ApiRestaurantCard } from "./types";
import { assignUniqueRestaurantImages, type CravingTile } from "@/lib/food-images";
import { formatMinutes, getPriceBandText } from "@/lib/format";
import { cn } from "@/lib/utils";

type SortMode = "relevance" | "rating" | "eta" | "price_asc";

export function CravingClient({
  craving,
  city,
  restaurants,
  hidden,
}: {
  craving: CravingTile;
  city: string;
  restaurants: ApiRestaurantCard[];
  hidden: ApiHiddenCounts;
}) {
  const [sortBy, setSortBy] = useState<SortMode>("relevance");
  const [minRating4, setMinRating4] = useState(false);
  const [fastOnly, setFastOnly] = useState(false);
  const [maxBand, setMaxBand] = useState<number | null>(null);
  const [showClosed, setShowClosed] = useState(false);

  const hasClosed = useMemo(
    () => restaurants.some((r) => !r.is_open),
    [restaurants],
  );

  const filtered = useMemo(() => {
    const list = restaurants.filter((r) => {
      if (!showClosed && !r.is_open) return false;
      if (minRating4 && r.rating < 4) return false;
      if (fastOnly && r.eta_minutes > 30) return false;
      if (maxBand !== null && r.price_band > maxBand) return false;
      return true;
    });

    const sorted = [...list];
    if (sortBy === "rating") sorted.sort((a, b) => b.rating - a.rating);
    else if (sortBy === "eta") sorted.sort((a, b) => a.eta_minutes - b.eta_minutes);
    else if (sortBy === "price_asc") sorted.sort((a, b) => a.price_band - b.price_band);
    return sorted;
  }, [restaurants, showClosed, minRating4, fastOnly, maxBand, sortBy]);

  const cardImages = useMemo(
    () => assignUniqueRestaurantImages(filtered),
    [filtered],
  );

  const hasAnyFilter =
    minRating4 || fastOnly || maxBand !== null || showClosed || sortBy !== "relevance";
  const hiddenSafety = hidden.by_allergen + hidden.by_diet;

  return (
    <div className="space-y-6 pb-8">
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

      {/* Title + Tagline (matching reference layout) */}
      <header className="space-y-2">
        <h1 className="text-4xl font-bold tracking-tight text-[var(--ink)]">
          {craving.label}
        </h1>
        <p className="max-w-2xl text-base text-[var(--ink-muted)]">
          {craving.tagline}
        </p>
      </header>

      {/* Rounded Filter Pills Bar */}
      <div className="no-scrollbar flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => {
            setSortBy("relevance");
            setMinRating4(false);
            setFastOnly(false);
            setMaxBand(null);
            setShowClosed(false);
          }}
          className={cn(
            "inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-sm font-medium transition-colors",
            hasAnyFilter
              ? "border-[var(--ink)] bg-[var(--ink)] text-white"
              : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--brand)]",
          )}
        >
          <span>Filter</span>
          <SlidersHorizontal className="h-3.5 w-3.5" />
        </button>

        {/* Sort By dropdown */}
        <div className="relative inline-flex shrink-0 items-center">
          <select
            aria-label="Sort By"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortMode)}
            className={cn(
              "h-10 appearance-none rounded-full border bg-[var(--surface)] pl-4 pr-9 text-sm font-medium transition-colors focus:border-[var(--brand)]",
              sortBy !== "relevance"
                ? "border-[var(--ink)] text-[var(--ink)]"
                : "border-[var(--line)] text-[var(--ink)]",
            )}
          >
            <option value="relevance">Sort By</option>
            <option value="rating">Rating: High to Low</option>
            <option value="eta">Delivery Time</option>
            <option value="price_asc">Cost: Low to High</option>
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-[var(--ink-muted)]" />
        </div>

        <button
          type="button"
          onClick={() => setMinRating4((v) => !v)}
          aria-pressed={minRating4}
          className={cn(
            "inline-flex h-10 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors",
            minRating4
              ? "border-[var(--ink)] bg-[var(--ink)] text-white"
              : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--brand)]",
          )}
        >
          Ratings 4.0+
        </button>

        <button
          type="button"
          onClick={() => setFastOnly((v) => !v)}
          aria-pressed={fastOnly}
          className={cn(
            "inline-flex h-10 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors",
            fastOnly
              ? "border-[var(--ink)] bg-[var(--ink)] text-white"
              : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--brand)]",
          )}
        >
          Delivery Time (&le;30m)
        </button>

        <button
          type="button"
          onClick={() => setMaxBand((prev) => (prev === 2 ? null : 2))}
          aria-pressed={maxBand === 2}
          className={cn(
            "inline-flex h-10 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors",
            maxBand === 2
              ? "border-[var(--ink)] bg-[var(--ink)] text-white"
              : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--brand)]",
          )}
        >
          Budget Friendly (₹₹)
        </button>

        {hasClosed && (
          <button
            type="button"
            onClick={() => setShowClosed((v) => !v)}
            aria-pressed={showClosed}
            className={cn(
              "inline-flex h-10 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors",
              showClosed
                ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--brand)]",
            )}
          >
            Show closed
          </button>
        )}
      </div>

      {/* Section Heading */}
      <div className="flex flex-wrap items-baseline justify-between gap-2 pt-2">
        <h2 className="text-2xl font-bold tracking-tight text-[var(--ink)]">
          Restaurants to explore
        </h2>
        <span className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
          {filtered.length} {filtered.length === 1 ? "place" : "places"} in {city}
        </span>
      </div>

      {hiddenSafety > 0 && (
        <p className="text-xs font-medium text-[var(--ink-muted)]">
          {hidden.by_allergen > 0
            ? `${hidden.by_allergen} dishes hidden for your allergens`
            : ""}
          {hidden.by_allergen > 0 && hidden.by_diet > 0 ? " · " : ""}
          {hidden.by_diet > 0
            ? `${hidden.by_diet} dishes hidden for your diet`
            : ""}
        </p>
      )}

      {/* 4-Column Clean Photo Grid (matching reference image) */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-6 py-14 text-center">
          <p className="text-base font-semibold text-[var(--ink)]">
            No {craving.label.toLowerCase()} spots match these filters in {city}.
          </p>
          <button
            type="button"
            onClick={() => {
              setSortBy("relevance");
              setMinRating4(false);
              setFastOnly(false);
              setMaxBand(null);
              setShowClosed(false);
            }}
            className="mt-4 inline-flex h-10 items-center rounded-xl bg-[var(--brand-cta)] px-5 text-sm font-semibold text-white hover:bg-[var(--brand-hover)]"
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
              className="group block space-y-2.5"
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

              <div className="space-y-0.5 px-0.5">
                <h3 className="truncate text-lg font-bold leading-tight text-[var(--ink)] group-hover:text-[var(--brand-cta)]">
                  {r.name}
                </h3>
                <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--ink)]">
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--rating-green)] text-white">
                    <Star className="h-3 w-3 fill-current" />
                  </span>
                  <span className="tabular-nums">{r.rating.toFixed(1)}</span>
                  <span className="text-[var(--ink-muted)]">•</span>
                  <span className="tabular-nums">{formatMinutes(r.eta_minutes)}</span>
                </div>
                <p className="truncate text-sm text-[var(--ink-muted)]">
                  {r.cuisine} · {getPriceBandText(r.price_band)}
                </p>
                <p className="truncate text-sm text-[var(--ink-muted)]">
                  {r.city}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
