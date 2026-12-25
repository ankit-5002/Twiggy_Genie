"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Timer,
} from "lucide-react";
import { useCart } from "./CartContext";
import { CartPanel } from "./Cards";
import { EmptyState, Modal, SkeletonCard } from "./primitives";
import type { ApiHiddenCounts, ApiRestaurantCard } from "./types";
import {
  CRAVING_TILES,
  assignUniqueRestaurantImages,
  getDishImage,
} from "@/lib/food-images";
import {
  formatMinutes,
  formatRupees,
  getTimeGreeting,
  getTimeSuggestionChip,
} from "@/lib/format";
import { cn } from "@/lib/utils";

const FILTER_CUISINES = [
  "South Indian",
  "North Indian",
  "Biryani",
  "Chinese",
  "Street Food",
  "Healthy",
  "Seafood",
  "Desserts",
] as const;

function getMealPeriodLabel(): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-IN", {
      hour: "numeric",
      hour12: false,
      timeZone: "Asia/Kolkata",
    }).format(new Date()),
  );
  if (hour < 11) return "breakfast";
  if (hour < 16) return "lunch";
  if (hour < 19) return "evening";
  return "dinner";
}

function capitalizeDiet(diet: string): string {
  if (diet === "nonveg") return "Non-Veg";
  if (diet === "veg") return "Veg";
  if (diet === "jain") return "Jain";
  if (diet === "eggetarian") return "Eggetarian";
  return diet;
}

export function HomeClient({
  userName,
  city,
  diet,
  budgetDefault,
  weatherHeadline,
  weatherQuery,
  availableOpenCuisines,
  availableAllCuisines,
  hasClosedRestaurants,
  initialRestaurants,
  initialHidden,
}: {
  userName: string;
  city: string;
  diet: string;
  budgetDefault: number | null;
  weatherHeadline?: string | null;
  weatherQuery?: string | null;
  availableOpenCuisines?: readonly string[];
  availableAllCuisines?: readonly string[];
  hasClosedRestaurants?: boolean;
  initialRestaurants?: ApiRestaurantCard[];
  initialHidden?: ApiHiddenCounts;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { cart, busyDishId, addDish, setQuantity } = useCart();

  const [queryInput, setQueryInput] = useState(searchParams.get("q") ?? "");
  const [restaurants, setRestaurants] = useState<ApiRestaurantCard[]>(
    initialRestaurants ?? [],
  );
  const [hidden, setHidden] = useState<ApiHiddenCounts>(
    initialHidden ?? {
      by_allergen: 0,
      by_diet: 0,
      by_price: 0,
      by_eta: 0,
    },
  );
  const [loading, setLoading] = useState(!initialRestaurants);
  const initialFilterKeyRef = React.useRef<string | null>(
    initialRestaurants
      ? JSON.stringify([
          searchParams.get("q") ?? "",
          searchParams.get("cuisine") ?? "",
          searchParams.get("minRating") ?? "",
          searchParams.get("maxEta") ?? "",
          searchParams.get("maxPrice") ?? "",
          searchParams.get("includeClosed") === "true",
        ])
      : null,
  );
  const [error, setError] = useState<string | null>(null);
  const [mismatch, setMismatch] = useState<{
    dishId: string;
    currentName: string;
    newName: string;
  } | null>(null);

  const q = searchParams.get("q") ?? "";
  const cuisine = searchParams.get("cuisine") ?? "";
  const minRating = searchParams.get("minRating") ?? "";
  const maxEta = searchParams.get("maxEta") ?? "";
  const maxPrice = searchParams.get("maxPrice") ?? "";
  const includeClosed = searchParams.get("includeClosed") === "true";

  const firstName = userName.trim().split(/\s+/)[0] || userName;
  const suggestion = getTimeSuggestionChip();
  const mealPeriod = getMealPeriodLabel();

  const [prevQ, setPrevQ] = useState(q);
  if (prevQ !== q) {
    setPrevQ(q);
    setQueryInput(q);
  }

  const updateFilter = useCallback(
    (patch: Record<string, string | null>) => {
      const next = new URLSearchParams(searchParams.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (!v) next.delete(k);
        else next.set(k, v);
      }
      const qs = next.toString();
      router.replace(qs ? `/home?${qs}` : "/home", { scroll: false });
    },
    [router, searchParams],
  );

  useEffect(() => {
    if (queryInput === q) return;
    const t = window.setTimeout(() => {
      updateFilter({ q: queryInput.trim() || null });
    }, 300);
    return () => window.clearTimeout(t);
  }, [queryInput, q, updateFilter]);

  const fetchRestaurants = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    if (q) params.set("query", q);
    if (cuisine) params.set("cuisine", cuisine);
    if (minRating) params.set("min_rating", minRating);
    if (maxEta) params.set("max_eta_minutes", maxEta);
    if (maxPrice) params.set("max_price", maxPrice);
    if (includeClosed) params.set("include_closed", "true");
    params.set("limit", "10");

    try {
      const res = await fetch(`/api/restaurants?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) {
        setError("Could not load restaurants. Please try again.");
        return;
      }
      const data = (await res.json()) as {
        restaurants: ApiRestaurantCard[];
        hidden: ApiHiddenCounts;
      };
      setRestaurants(data.restaurants);
      setHidden(data.hidden);
    } catch {
      setError("Could not load restaurants. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [q, cuisine, minRating, maxEta, maxPrice, includeClosed]);

  useEffect(() => {
    const filterKey = JSON.stringify([
      q,
      cuisine,
      minRating,
      maxEta,
      maxPrice,
      includeClosed,
    ]);
    if (initialFilterKeyRef.current === filterKey) {
      initialFilterKeyRef.current = null;
      return;
    }
    initialFilterKeyRef.current = null;

    let cancelled = false;
    async function run() {
      setLoading(true);
      const params = new URLSearchParams();
      if (q) params.set("query", q);
      if (cuisine) params.set("cuisine", cuisine);
      if (minRating) params.set("min_rating", minRating);
      if (maxEta) params.set("max_eta_minutes", maxEta);
      if (maxPrice) params.set("max_price", maxPrice);
      if (includeClosed) params.set("include_closed", "true");
      params.set("limit", "10");

      try {
        const res = await fetch(`/api/restaurants?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          if (!cancelled) setError("Could not load restaurants. Please try again.");
          return;
        }
        const data = (await res.json()) as {
          restaurants: ApiRestaurantCard[];
          hidden: ApiHiddenCounts;
        };
        if (!cancelled) {
          setRestaurants(data.restaurants);
          setHidden(data.hidden);
          setError(null);
        }
      } catch {
        if (!cancelled) setError("Could not load restaurants. Please try again.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [q, cuisine, minRating, maxEta, maxPrice, includeClosed]);

  const curated = useMemo(() => {
    return restaurants
      .filter((r) => r.is_open && r.matching_dishes.length > 0)
      .slice()
      .sort((a, b) => b.rating - a.rating)
      .slice(0, 2);
  }, [restaurants]);

  const availableCuisineList = includeClosed
    ? (availableAllCuisines ?? FILTER_CUISINES)
    : (availableOpenCuisines ?? FILTER_CUISINES);

  const visibleCravingTiles = useMemo(() => {
    const allowed = new Set(availableCuisineList);
    return CRAVING_TILES.filter(
      (tile) => allowed.has(tile.cuisine) || cuisine === tile.cuisine,
    );
  }, [availableCuisineList, cuisine]);

  // Match curated cards truthfully to their dish photo; keep grid restaurants distinct
  const { curatedImages, gridImages } = useMemo(() => {
    const used = new Set<string>(visibleCravingTiles.map((t) => t.image));
    const cMap = new Map<string, string>();
    for (const rest of curated) {
      const dishName = rest.matching_dishes[0]?.name ?? rest.cuisine;
      const dishImg = getDishImage(dishName, rest.id);
      cMap.set(rest.id, dishImg);
      used.add(dishImg);
    }
    const gMap = assignUniqueRestaurantImages(restaurants, used);
    return { curatedImages: cMap, gridImages: gMap };
  }, [curated, restaurants, visibleCravingTiles]);

  async function handleQuickAdd(dishId: string, restaurantName: string) {
    const res = await addDish(dishId, 1, false);
    if (res.mismatch) {
      setMismatch({
        dishId,
        currentName: res.mismatch.currentName,
        newName: restaurantName,
      });
    }
  }

  const hasAnyFilter = Boolean(
    q || cuisine || minRating || maxEta || maxPrice || includeClosed,
  );
  const totalHiddenSafety = hidden.by_allergen + hidden.by_diet;
  const itemCount = cart?.lines.reduce((sum, l) => sum + l.quantity, 0) ?? 0;

  const geniePick = curated[0];
  const genieDish = geniePick?.matching_dishes[0];

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_290px] xl:grid-cols-[1fr_300px]">
      {/* Left Main Column: Cravings, Curated Picks, Filterable Grid */}
      <div className="min-w-0 space-y-8">
        {/* Mobile search box (desktop uses centered topbar pill) */}
        <div className="relative md:hidden">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
          <input
            type="search"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder={`Search dishes, cuisines, or ${city} spots`}
            aria-label="Search dishes, cuisines, or restaurants"
            className="h-11 w-full rounded-full border border-[var(--line)] bg-[var(--surface)] pl-10 pr-4 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
          />
        </div>

        {/* Section 1: Explore by craving */}
        <section aria-labelledby="craving-heading" className="space-y-3.5">
          <div className="flex items-baseline justify-between gap-4">
            <h1
              id="craving-heading"
              className="text-2xl font-bold tracking-tight text-[var(--ink)]"
            >
              Explore by craving
            </h1>
            <span className="hidden text-xs font-medium text-[var(--ink-muted)] sm:inline">
              Tap a dish to filter
            </span>
          </div>

          <div className="grid grid-cols-3 gap-3 sm:flex sm:flex-wrap">
            {visibleCravingTiles.map((tile) => (
              <Link
                key={tile.slug}
                href={`/cravings/${tile.slug}`}
                className="group flex flex-col items-center gap-2 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3 py-3.5 transition-all hover:border-[var(--brand)] sm:min-w-[116px] sm:flex-1"
                style={{ boxShadow: "var(--shadow-card)" }}
              >
                <span className="h-16 w-16 overflow-hidden rounded-full bg-[var(--surface-warm)] sm:h-[72px] sm:w-[72px]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={tile.image}
                    alt={tile.label}
                    className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                  />
                </span>
                <span className="truncate text-xs font-semibold text-[var(--ink)] sm:text-sm">
                  {tile.label}
                </span>
              </Link>
            ))}
          </div>
        </section>

        {/* Section 2: Curated editorial spotlight cards */}
        {!loading && curated.length > 0 && (
          <section aria-labelledby="curated-heading" className="space-y-3.5">
            <h2
              id="curated-heading"
              className="text-xl font-bold tracking-tight text-[var(--ink)]"
            >
              Curated {mealPeriod} spots in {city}
            </h2>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {curated.map((rest, idx) => {
                const topDish = rest.matching_dishes[0]!;
                const label = idx === 0 ? "GENIE PICK" : "TOP RATED";
                return (
                  <article
                    key={rest.id}
                    className="flex flex-col overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] sm:flex-row"
                    style={{ boxShadow: "var(--shadow-card)" }}
                  >
                    <Link
                      href={`/restaurants/${rest.id}`}
                      className="aspect-video shrink-0 overflow-hidden bg-[var(--surface-warm)] sm:aspect-auto sm:w-36"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={curatedImages.get(rest.id) ?? getDishImage(topDish.name, rest.id)}
                        alt={rest.name}
                        className="h-full w-full object-cover transition-transform duration-200 hover:scale-105"
                      />
                    </Link>

                    <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold tracking-wide text-[var(--brand-cta)]">
                            {label}
                          </span>
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[var(--rating-green)] px-2 py-0.5 text-[11px] font-bold tabular-nums text-white">
                            {rest.rating.toFixed(1)} ★
                          </span>
                        </div>
                        <Link
                          href={`/restaurants/${rest.id}`}
                          className="block truncate text-base font-bold text-[var(--ink)] hover:text-[var(--brand-cta)]"
                        >
                          {rest.name}
                        </Link>
                        <p className="line-clamp-2 text-xs text-[var(--ink-muted)]">
                          {topDish.name} · {formatMinutes(rest.eta_minutes)}
                        </p>
                      </div>

                      <div className="flex items-center justify-between border-t border-[var(--line)] pt-2.5">
                        <span className="font-mono text-xs font-semibold tabular-nums text-[var(--ink)]">
                          {formatRupees(topDish.price)}
                        </span>
                        <button
                          type="button"
                          disabled={busyDishId === topDish.id}
                          onClick={() => void handleQuickAdd(topDish.id, rest.name)}
                          className="rounded-lg bg-[var(--brand-tint)] px-3 py-1.5 text-xs font-bold text-[var(--brand-cta)] transition-colors hover:bg-[var(--brand-cta)] hover:text-white disabled:opacity-50"
                        >
                          + Add
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* Section 3: Filterable restaurant grid */}
        <section aria-labelledby="directory-heading" className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2
              id="directory-heading"
              className="text-xl font-bold tracking-tight text-[var(--ink)]"
            >
              All {city} restaurants
            </h2>
            {!loading && (
              <span className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
                {restaurants.length} {restaurants.length === 1 ? "place" : "places"} nearby
              </span>
            )}
          </div>

          {/* Filter Pills */}
          <div className="no-scrollbar flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setQueryInput("");
                router.replace("/home", { scroll: false });
              }}
              aria-pressed={!hasAnyFilter}
              className={cn(
                "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-colors",
                !hasAnyFilter
                  ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                  : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--brand)]",
              )}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              All
            </button>

            <button
              type="button"
              onClick={() =>
                updateFilter({ minRating: minRating === "4" ? null : "4" })
              }
              aria-pressed={minRating === "4"}
              className={cn(
                "inline-flex h-9 shrink-0 items-center rounded-full border px-3.5 text-xs font-semibold transition-colors",
                minRating === "4"
                  ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                  : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--brand)]",
              )}
            >
              Rating 4+
            </button>

            <button
              type="button"
              onClick={() =>
                updateFilter({ maxEta: maxEta === "30" ? null : "30" })
              }
              aria-pressed={maxEta === "30"}
              className={cn(
                "inline-flex h-9 shrink-0 items-center rounded-full border px-3.5 text-xs font-semibold transition-colors",
                maxEta === "30"
                  ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                  : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--brand)]",
              )}
            >
              Fast delivery
            </button>

            {budgetDefault && (
              <button
                type="button"
                onClick={() =>
                  updateFilter({
                    maxPrice:
                      maxPrice === String(budgetDefault)
                        ? null
                        : String(budgetDefault),
                  })
                }
                aria-pressed={maxPrice === String(budgetDefault)}
                className={cn(
                  "inline-flex h-9 shrink-0 items-center rounded-full border px-3.5 text-xs font-semibold transition-colors",
                  maxPrice === String(budgetDefault)
                    ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                    : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--brand)]",
                )}
              >
                Under ₹{budgetDefault}
              </button>
            )}

            {hasClosedRestaurants !== false && (
              <button
                type="button"
                onClick={() =>
                  updateFilter({ includeClosed: includeClosed ? null : "true" })
                }
                aria-pressed={includeClosed}
                className={cn(
                  "inline-flex h-9 shrink-0 items-center rounded-full border px-3.5 text-xs font-semibold transition-colors",
                  includeClosed
                    ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                    : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--brand)]",
                )}
              >
                Show closed
              </button>
            )}

            {(() => {
              const basePool = includeClosed
                ? (availableAllCuisines ?? FILTER_CUISINES)
                : (availableOpenCuisines ?? FILTER_CUISINES);
              const visibleCuisines =
                cuisine && !basePool.includes(cuisine)
                  ? [...basePool, cuisine]
                  : basePool;
              return visibleCuisines.map((c) => {
                const selected = cuisine === c;
                return (
                  <button
                    key={c}
                    type="button"
                    onClick={() => updateFilter({ cuisine: selected ? null : c })}
                    aria-pressed={selected}
                    className={cn(
                      "inline-flex h-9 shrink-0 items-center rounded-full border px-3.5 text-xs font-semibold transition-colors",
                      selected
                        ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                        : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--brand)]",
                    )}
                  >
                    {c}
                  </button>
                );
              });
            })()}
          </div>

          {/* Safety Hidden Count */}
          {!loading && totalHiddenSafety > 0 && (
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

          {/* Grid */}
          {loading ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <SkeletonCard key={idx} />
              ))}
            </div>
          ) : error ? (
            <EmptyState
              title={error}
              actionLabel="Retry"
              onAction={() => void fetchRestaurants()}
            />
          ) : restaurants.length === 0 ? (
            <EmptyState
              title="No matching restaurants. Try clearing a filter or searching another dish."
              actionLabel={hasAnyFilter ? "Clear filters" : undefined}
              onAction={
                hasAnyFilter
                  ? () => {
                      setQueryInput("");
                      router.replace("/home");
                    }
                  : undefined
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
              {restaurants.map((r) => (
                <Link
                  key={r.id}
                  href={`/restaurants/${r.id}`}
                  className="flex h-full flex-col overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] transition-shadow hover:shadow-[var(--shadow-float)]"
                  style={{ boxShadow: "var(--shadow-card)" }}
                >
                  <div className="relative aspect-video w-full overflow-hidden bg-[var(--surface-warm)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={gridImages.get(r.id) ?? getDishImage(r.name, r.id)}
                      alt={r.name}
                      className={cn(
                        "h-full w-full object-cover transition-transform duration-200 hover:scale-105",
                        !r.is_open && "opacity-55 grayscale",
                      )}
                    />
                    {!r.is_open && (
                      <span className="absolute left-2.5 top-2.5 rounded-full bg-[var(--warning-tint)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--warning)]">
                        Closed now
                      </span>
                    )}
                  </div>
                  <div className="flex items-start justify-between gap-2 p-3.5">
                    <div className="min-w-0 space-y-1">
                      <h3 className="truncate text-[15px] font-bold text-[var(--ink)]">
                        {r.name}
                      </h3>
                      <p className="truncate text-xs text-[var(--ink-muted)]">
                        {r.cuisine} · {r.city}
                      </p>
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
        </section>
      </div>

      {/* Right Sticky Rail (compact): Genie Concierge + Live Cart Panel */}
      <aside className="hidden space-y-4 lg:sticky lg:top-24 lg:block">
        {/* Genie Concierge Card */}
        <section
          aria-labelledby="genie-card-heading"
          className="space-y-3.5 rounded-2xl border border-[var(--line)] bg-[var(--surface-warm)] p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ink-muted)]">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--brand)]" />
              <span className="truncate">{getTimeGreeting()} · {capitalizeDiet(diet)}</span>
            </span>
            <span className="shrink-0 text-[10px] font-bold tracking-wide text-[var(--brand-cta)]">
              TWIGGY GENIE
            </span>
          </div>

          <div className="space-y-1">
            <h2
              id="genie-card-heading"
              className="text-lg font-bold leading-snug text-[var(--ink)]"
            >
              What sounds good today, {firstName}?
            </h2>
            <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
              {weatherHeadline
                ? weatherHeadline
                : genieDish && geniePick
                  ? `Good for ${mealPeriod} — try ${genieDish.name} from ${geniePick.name}.`
                  : suggestion.label}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {visibleCravingTiles.slice(0, 2).map((tile) => (
              <button
                key={tile.cuisine}
                type="button"
                onClick={() => updateFilter({ cuisine: tile.cuisine })}
                className="rounded-full border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink)] hover:border-[var(--brand)]"
              >
                {tile.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => updateFilter({ maxEta: "30" })}
              className="rounded-full border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ink)] hover:border-[var(--brand)]"
            >
              Under 30 min
            </button>
          </div>

          <Link
            href={
              genieDish
                ? `/genie?q=${encodeURIComponent(`Tell me about ${genieDish.name} from ${geniePick!.name}`)}`
                : weatherQuery
                  ? `/genie?q=${encodeURIComponent(weatherQuery)}`
                  : "/genie"
            }
            className="flex h-10 w-full items-center justify-center rounded-xl bg-[var(--brand-cta)] px-3 text-xs font-bold text-white transition-colors hover:bg-[var(--brand-hover)]"
          >
            <span className="truncate">
              {genieDish ? `Try ${genieDish.name}` : "Ask Genie"}
            </span>
          </Link>
        </section>

        {/* Live Cart Panel */}
        <section
          aria-labelledby="home-cart-heading"
          className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4"
        >
          <div className="flex items-center justify-between border-b border-[var(--line)] pb-2.5">
            <h2
              id="home-cart-heading"
              className="text-sm font-bold text-[var(--ink)]"
            >
              Your cart
            </h2>
            <span className="font-mono text-xs tabular-nums text-[var(--ink-muted)]">
              {itemCount} {itemCount === 1 ? "item" : "items"}
            </span>
          </div>

          {!cart || cart.lines.length === 0 ? (
            <div className="flex flex-col items-center gap-2 rounded-xl bg-[var(--surface-warm)] px-3 py-6 text-center">
              <ShoppingBag className="h-5 w-5 text-[var(--ink-muted)]" />
              <p className="text-sm font-bold text-[var(--ink)]">
                Your cart is empty
              </p>
              <p className="text-xs text-[var(--ink-muted)]">
                Tap + Add on any dish to start your {city} order.
              </p>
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
      </aside>

      {/* Mobile Floating Ask Genie Shortcut */}
      <Link
        href={q ? `/genie?q=${encodeURIComponent(q)}` : "/genie"}
        className="fixed bottom-20 right-4 z-20 inline-flex h-12 items-center gap-2 rounded-full bg-[var(--brand-cta)] px-5 text-sm font-semibold text-white transition-transform hover:scale-[1.02] lg:hidden"
        style={{ boxShadow: "var(--shadow-float)" }}
      >
        <Sparkles className="h-4 w-4" />
        Ask Genie
      </Link>

      {/* Replace Cart Confirmation Modal */}
      <Modal
        open={mismatch !== null}
        title="Start a new cart?"
        onClose={() => setMismatch(null)}
      >
        <p className="text-sm text-[var(--ink-muted)]">
          Your cart already has items from{" "}
          <strong className="text-[var(--ink)]">{mismatch?.currentName}</strong>.
          Replace it with items from{" "}
          <strong className="text-[var(--ink)]">{mismatch?.newName}</strong>?
        </p>
        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={() => setMismatch(null)}
            className="flex-1 rounded-[10px] border border-[var(--line)] py-2.5 text-sm font-semibold text-[var(--ink)]"
          >
            Keep current
          </button>
          <button
            type="button"
            onClick={async () => {
              const target = mismatch;
              setMismatch(null);
              if (target) {
                await addDish(target.dishId, 1, true);
              }
            }}
            className="flex-1 rounded-[10px] bg-[var(--brand-cta)] py-2.5 text-sm font-semibold text-white"
          >
            Start new cart
          </button>
        </div>
      </Modal>
    </div>
  );
}
