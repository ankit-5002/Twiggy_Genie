"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Timer,
} from "lucide-react";
import { useCart } from "./CartContext";
import { CartPanel } from "./Cards";
import {
  FilterModal,
  type FilterSortMode,
  type FilterState,
  type VegFilterMode,
} from "./FilterModal";
import { RestaurantFilterBar } from "./RestaurantFilterBar";
import { SeasonalBanner } from "./SeasonalBanner";
import { EmptyState, Modal, PriceCoin, SkeletonCard } from "./primitives";
import type { ApiHiddenCounts, ApiRestaurantCard } from "./types";
import {
  CRAVING_TILES,
  assignUniqueRestaurantImages,
  getCuisineImage,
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
  budgetDefault: _budgetDefault,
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
  const [filterOpen, setFilterOpen] = useState(false);
  const [sortBy, setSortBy] = useState<FilterSortMode>("relevance");
  const [vegMode, setVegMode] = useState<VegFilterMode>("all");
  const [budgetBand, setBudgetBand] = useState<number | null>(null);
  const [selectedCuisines, setSelectedCuisines] = useState<string[]>([]);

  const q = searchParams.get("q") ?? "";
  const cuisine = searchParams.get("cuisine") ?? "";
  const minRating = searchParams.get("minRating") ?? "";
  const maxEta = searchParams.get("maxEta") ?? "";
  const maxPrice = searchParams.get("maxPrice") ?? "";
  const includeClosed = searchParams.get("includeClosed") === "true";

  const activeFilterCount =
    (minRating ? 1 : 0) +
    (maxEta ? 1 : 0) +
    (vegMode !== "all" ? 1 : 0) +
    (budgetBand !== null ? 1 : 0) +
    selectedCuisines.length +
    (includeClosed ? 1 : 0);

  const sortedRestaurants = useMemo(() => {
    let list = [...restaurants];
    if (budgetBand !== null) {
      list = list.filter((r) => r.price_band === budgetBand);
    }
    if (selectedCuisines.length > 0) {
      const allowed = new Set(selectedCuisines);
      list = list.filter((r) => allowed.has(r.cuisine));
    }
    if (vegMode === "veg") {
      list = list.filter(
        (r) =>
          r.matching_dishes.length > 0 &&
          r.matching_dishes.every((d) => d.veg_type === "veg"),
      );
    } else if (vegMode === "nonveg") {
      list = list.filter((r) =>
        r.matching_dishes.some((d) => d.veg_type === "nonveg"),
      );
    }
    if (minRating) {
      const threshold = Number(minRating);
      if (Number.isFinite(threshold)) {
        list = list.filter((r) => r.rating >= threshold);
      }
    }
    if (sortBy === "rating") list.sort((a, b) => b.rating - a.rating);
    else if (sortBy === "eta") list.sort((a, b) => a.eta_minutes - b.eta_minutes);
    else if (sortBy === "price_asc") list.sort((a, b) => a.price_band - b.price_band);
    else if (sortBy === "price_desc") list.sort((a, b) => b.price_band - a.price_band);
    return list;
  }, [restaurants, budgetBand, selectedCuisines, vegMode, minRating, sortBy]);

  const currentFilterState: FilterState = {
    sortBy,
    vegMode,
    maxEta: maxEta ? Number(maxEta) : null,
    minRating: minRating ? Number(minRating) : null,
    budgetBand,
    cuisines: selectedCuisines,
    showClosed: includeClosed,
  };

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

  const cravingScrollRef = React.useRef<HTMLDivElement | null>(null);

  const visibleCravingTiles = useMemo(() => {
    const citySet = new Set<string>([
      ...(availableAllCuisines ?? availableOpenCuisines ?? FILTER_CUISINES),
      ...(availableOpenCuisines ?? []),
    ]);
    const known = CRAVING_TILES.filter((tile) => citySet.has(tile.cuisine));
    const knownCuisines = new Set(known.map((t) => t.cuisine));
    const extras = [...citySet]
      .filter((c) => !knownCuisines.has(c))
      .sort()
      .map((c) => ({
        slug: c.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""),
        label: c,
        tagline: `Fresh ${c} favourites delivered to your door.`,
        cuisine: c,
        image: getCuisineImage(c, c),
      }));
    return [...known, ...extras];
  }, [availableAllCuisines, availableOpenCuisines]);

  const scrollCravings = useCallback((dir: "left" | "right") => {
    const el = cravingScrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === "right" ? 320 : -320, behavior: "smooth" });
  }, []);

  // Match curated cards truthfully to their dish photo; keep grid restaurants distinct
  const { curatedImages, gridImages } = useMemo(() => {
    const used = new Set<string>(visibleCravingTiles.map((t) => t.image));
    const cMap = new Map<string, string>();
    for (const rest of curated) {
      const topDish = rest.matching_dishes[0];
      const dishName = topDish?.base_name ?? topDish?.name ?? rest.cuisine;
      const dishImg = getDishImage(dishName, topDish?.id ?? rest.id);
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
  const secondaryPick = curated[1];
  const secondaryDish = secondaryPick?.matching_dishes[0];
  const bannerFeaturedImg = genieDish
    ? getDishImage(genieDish.base_name, genieDish.id)
    : "/images/food/dishes/rasmalai-2.jpg";
  const bannerSecondaryImg = secondaryDish
    ? getDishImage(secondaryDish.base_name, secondaryDish.id)
    : "/images/food/dishes/dal-makhani-1.jpg";
  const bannerSubtitle = weatherHeadline
    ? weatherHeadline
    : genieDish && geniePick
      ? `Good for ${mealPeriod} — try ${genieDish.name} from ${geniePick.name}.`
      : suggestion.label;
  const bannerCtaHref = genieDish
    ? `/genie?q=${encodeURIComponent(`Tell me about ${genieDish.name} from ${geniePick!.name}`)}`
    : weatherQuery
      ? `/genie?q=${encodeURIComponent(weatherQuery)}`
      : "/genie";

  return (
    <div className="space-y-12 pb-6">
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

      {/* Full-width self-changing seasonal banner (replaces right-rail Genie card) */}
      <SeasonalBanner
        firstName={firstName}
        city={city}
        dietLabel={capitalizeDiet(diet)}
        greetingLabel={getTimeGreeting()}
        mealPeriod={mealPeriod}
        subtitleText={bannerSubtitle}
        primaryCtaLabel="Ask Genie"
        primaryCtaHref={bannerCtaHref}
        featuredDishImage={bannerFeaturedImg}
        secondaryDishImage={bannerSecondaryImg}
        cravingChips={visibleCravingTiles.slice(0, 2).map((t) => ({
          label: t.label,
          cuisine: t.cuisine,
        }))}
        onSelectCuisine={(c) => updateFilter({ cuisine: c })}
        onSelectFast={() => updateFilter({ maxEta: "30" })}
      />

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[1fr_290px] xl:grid-cols-[1fr_300px]">
        {/* Left Main Column: Cravings, Curated Picks, Filterable Grid */}
        <div className="min-w-0 space-y-12">
          {/* Section 1: Explore by craving */}
          <section aria-labelledby="craving-heading" className="space-y-5">
            <div className="flex items-center justify-between gap-4">
              <h1
                id="craving-heading"
                className="text-2xl font-extrabold tracking-tight text-[var(--ink)] sm:text-[26px]"
              >
                Explore by craving
              </h1>

              {visibleCravingTiles.length > 6 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => scrollCravings("left")}
                    aria-label="Scroll cravings left"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand-cta)]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollCravings("right")}
                    aria-label="Scroll cravings right"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand-cta)]"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            <div
              ref={cravingScrollRef}
              className={cn(
                "no-scrollbar flex flex-nowrap items-start gap-5 overflow-x-auto scroll-smooth pb-1",
                visibleCravingTiles.length <= 6 && "md:justify-between",
              )}
            >
              {visibleCravingTiles.map((tile) => (
                <Link
                  key={tile.slug}
                  href={`/cravings/${tile.slug}`}
                  className={cn(
                    "group flex shrink-0 flex-col items-center gap-2.5 text-center",
                    visibleCravingTiles.length > 6
                      ? "w-[116px] sm:w-[126px] lg:w-[calc((100%-100px)/6)] lg:min-w-[120px]"
                      : "w-[116px] sm:w-[126px] md:flex-1",
                  )}
                >
                  <span className="rounded-full border-2 border-red-600 p-1 transition-colors duration-200 group-hover:border-red-700">
                    <span
                      className="block h-24 w-24 overflow-hidden rounded-full bg-[var(--surface-warm)] sm:h-28 sm:w-28 md:h-[112px] md:w-[112px]"
                      style={{ boxShadow: "var(--shadow-card)" }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={tile.image}
                        alt={tile.label}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-110"
                      />
                    </span>
                  </span>
                  <span className="text-xs font-bold text-[var(--ink)] transition-colors group-hover:text-[var(--brand-cta)] sm:text-sm">
                    {tile.label}
                  </span>
                </Link>
              ))}
            </div>
          </section>

          {/* Section 2: Curated editorial spotlight cards */}
          {!loading && curated.length > 0 && (
            <section aria-labelledby="curated-heading" className="space-y-5">
              <h2
                id="curated-heading"
                className="text-2xl font-extrabold tracking-tight text-[var(--ink)] sm:text-[26px]"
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
                          <p className="flex items-center gap-1 text-xs text-[var(--ink-muted)]">
                            <span className="truncate">{topDish.name}</span>
                            <span aria-hidden="true">·</span>
                            <Timer className="h-3.5 w-3.5 shrink-0" />
                            <span className="shrink-0 tabular-nums">{formatMinutes(rest.eta_minutes)}</span>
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
          <section aria-labelledby="directory-heading" className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2
                  id="directory-heading"
                  className="text-2xl font-extrabold tracking-tight text-[var(--ink)] sm:text-[26px]"
                >
                  All {city} restaurants
                </h2>
                {!loading && (
                  <span className="rounded-full bg-[var(--surface-warm)] px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-[var(--ink-muted)]">
                    {sortedRestaurants.length} {sortedRestaurants.length === 1 ? "place" : "places"}
                  </span>
                )}
              </div>

              {!loading && totalHiddenSafety > 0 && (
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
                    {totalHiddenSafety === 1 ? "dish hidden" : "dishes hidden"}
                  </span>
                </span>
              )}
            </div>

            {/* Unified Filter Bar: Filter + Sort by + Veg/Non-Veg toggles */}
            <RestaurantFilterBar
              activeFilterCount={activeFilterCount}
              sortBy={sortBy}
              vegMode={vegMode}
              profileDiet={diet}
              onOpenFilters={() => setFilterOpen(true)}
              onChangeSort={setSortBy}
              onChangeVegMode={setVegMode}
            />

            {/* Grid */}
            {loading ? (
              <div className="grid grid-cols-1 gap-4 pt-3 sm:grid-cols-2 md:grid-cols-3">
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
            ) : sortedRestaurants.length === 0 ? (
              <EmptyState
                title="No matching restaurants. Try clearing a filter or searching another dish."
                actionLabel={activeFilterCount > 0 || hasAnyFilter ? "Clear filters" : undefined}
                onAction={
                  activeFilterCount > 0 || hasAnyFilter
                    ? () => {
                      setQueryInput("");
                      setSortBy("relevance");
                      setVegMode("all");
                      setBudgetBand(null);
                      setSelectedCuisines([]);
                      router.replace("/home", { scroll: false });
                    }
                    : undefined
                }
              />
            ) : (
              <div className="grid grid-cols-1 gap-x-6 gap-y-7 pt-3 sm:grid-cols-2 md:grid-cols-3">
                {sortedRestaurants.map((r) => (
                  <Link
                    key={r.id}
                    href={`/restaurants/${r.id}`}
                    className="group relative z-0 -m-2.5 flex h-full flex-col rounded-2xl border border-transparent p-2.5 transition-all duration-200 hover:z-10 hover:border-[var(--line)] hover:bg-[var(--surface)] hover:shadow-[var(--shadow-float)]"
                  >
                    <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-[var(--surface-warm)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={gridImages.get(r.id) ?? getDishImage(r.name, r.id)}
                        alt={r.name}
                        className={cn(
                          "h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]",
                          !r.is_open && "opacity-55 grayscale",
                        )}
                      />
                      {!r.is_open && (
                        <span className="absolute left-2.5 top-2.5 rounded-full bg-[var(--warning-tint)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--warning)]">
                          Closed now
                        </span>
                      )}
                    </div>
                    <div className="flex items-start justify-between gap-2 px-0.5 pt-3">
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
          </section>
        </div>

        {/* Right Sticky Rail: Live Cart Panel */}
        <aside className="hidden space-y-4 lg:sticky lg:top-24 lg:block">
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

        {/* Swiggy-style 2-Pane Filter Dialog */}
        <FilterModal
          open={filterOpen}
          value={currentFilterState}
          availableCuisines={visibleCravingTiles.map((t) => t.cuisine)}
          hasClosedRestaurants={hasClosedRestaurants !== false}
          profileDiet={diet}
          onClose={() => setFilterOpen(false)}
          onApply={(next) => {
            setSortBy(next.sortBy);
            setVegMode(next.vegMode);
            setBudgetBand(next.budgetBand);
            setSelectedCuisines(next.cuisines);
            updateFilter({
              minRating: next.minRating !== null ? String(next.minRating) : null,
              maxEta: next.maxEta !== null ? String(next.maxEta) : null,
              includeClosed: next.showClosed ? "true" : null,
            });
          }}
        />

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
    </div>
  );
}
