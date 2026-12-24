"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, Sparkles } from "lucide-react";
import { RestaurantCard } from "./Cards";
import { EmptyState, SkeletonCard } from "./primitives";
import type { ApiHiddenCounts, ApiRestaurantCard } from "./types";
import { getTimeGreeting, getTimeSuggestionChip } from "@/lib/format";
import { cn } from "@/lib/utils";

const CUISINES = [
  "South Indian",
  "North Indian",
  "Biryani",
  "Chinese",
  "Street Food",
  "Healthy",
  "Seafood",
  "Desserts",
] as const;

export function HomeClient({
  city,
  diet,
  budgetDefault,
  weatherHeadline,
  weatherQuery,
}: {
  city: string;
  diet: string;
  budgetDefault: number | null;
  weatherHeadline?: string | null;
  weatherQuery?: string | null;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [queryInput, setQueryInput] = useState(searchParams.get("q") ?? "");
  const [restaurants, setRestaurants] = useState<ApiRestaurantCard[]>([]);
  const [hidden, setHidden] = useState<ApiHiddenCounts>({
    by_allergen: 0,
    by_diet: 0,
    by_price: 0,
    by_eta: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const q = searchParams.get("q") ?? "";
  const cuisine = searchParams.get("cuisine") ?? "";
  const minRating = searchParams.get("minRating") ?? "";
  const maxEta = searchParams.get("maxEta") ?? "";
  const maxPrice = searchParams.get("maxPrice") ?? "";
  const includeClosed = searchParams.get("includeClosed") === "true";

  const suggestion = getTimeSuggestionChip();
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

  // 300ms debounce search box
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
        throw new Error("Failed");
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
    let cancelled = false;
    async function run() {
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
        if (!res.ok) throw new Error("Failed");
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
        if (!cancelled) {
          setError("Could not load restaurants. Please try again.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [q, cuisine, minRating, maxEta, maxPrice, includeClosed]);

  const hasAnyFilter = Boolean(
    q || cuisine || minRating || maxEta || maxPrice || includeClosed,
  );
  const totalHiddenSafety = hidden.by_allergen + hidden.by_diet;

  return (
    <div className="space-y-5">
      {/* Greeting Strip */}
      <section className="flex flex-col justify-between gap-3 rounded-2xl bg-[var(--surface-warm)] p-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-medium text-[var(--ink-muted)]">
            {getTimeGreeting()} · {city} · {diet}
          </p>
          <h1 className="mt-0.5 text-2xl font-bold text-[var(--ink)]">
            What sounds good today?
          </h1>
          {weatherHeadline && (
            <p className="mt-1 text-xs text-[var(--ink-muted)]">
              {weatherHeadline}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            const target = weatherQuery || suggestion.query;
            setQueryInput(target);
            updateFilter({ q: target });
          }}
          className="inline-flex h-10 shrink-0 items-center self-start rounded-full border border-[var(--line)] bg-[var(--surface)] px-4 text-sm font-medium text-[var(--ink)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand)] sm:self-center"
        >
          {weatherQuery ? `Try ${weatherQuery}` : suggestion.label}
        </button>
      </section>

      {/* Search Box */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
        <input
          type="search"
          value={queryInput}
          onChange={(e) => setQueryInput(e.target.value)}
          placeholder="Search restaurants, cuisines, or dishes"
          aria-label="Search restaurants, cuisines, or dishes"
          className="h-11 w-full rounded-[10px] border border-[var(--line)] bg-[var(--surface)] pl-10 pr-4 text-base text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
        />
      </div>

      {/* Filter Chips Row */}
      <div className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
        <button
          type="button"
          onClick={() =>
            updateFilter({ minRating: minRating === "4" ? null : "4" })
          }
          aria-pressed={minRating === "4"}
          className={cn(
            "inline-flex h-10 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors",
            minRating === "4"
              ? "border-[var(--brand)] bg-[var(--brand-tint)] text-[var(--brand)]"
              : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]",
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
            "inline-flex h-10 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors",
            maxEta === "30"
              ? "border-[var(--brand)] bg-[var(--brand-tint)] text-[var(--brand)]"
              : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]",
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
              "inline-flex h-10 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors",
              maxPrice === String(budgetDefault)
                ? "border-[var(--brand)] bg-[var(--brand-tint)] text-[var(--brand)]"
                : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]",
            )}
          >
            Under ₹{budgetDefault}
          </button>
        )}

        <button
          type="button"
          onClick={() =>
            updateFilter({ includeClosed: includeClosed ? null : "true" })
          }
          aria-pressed={includeClosed}
          className={cn(
            "inline-flex h-10 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors",
            includeClosed
              ? "border-[var(--brand)] bg-[var(--brand-tint)] text-[var(--brand)]"
              : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]",
          )}
        >
          Show closed
        </button>

        {CUISINES.map((c) => {
          const selected = cuisine === c;
          return (
            <button
              key={c}
              type="button"
              onClick={() => updateFilter({ cuisine: selected ? null : c })}
              aria-pressed={selected}
              className={cn(
                "inline-flex h-10 shrink-0 items-center rounded-full border px-4 text-sm font-medium transition-colors",
                selected
                  ? "border-[var(--brand)] bg-[var(--brand-tint)] text-[var(--brand)]"
                  : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]",
              )}
            >
              {c}
            </button>
          );
        })}
      </div>

      {/* Hidden Safety Count */}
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

      {/* Results Grid */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
          title="No restaurants match. Try another word or clear the filters."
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
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {restaurants.map((r) => (
            <RestaurantCard key={r.id} restaurant={r} />
          ))}
        </div>
      )}

      {/* Floating Ask Genie Shortcut */}
      <Link
        href={
          q ? `/genie?q=${encodeURIComponent(q)}` : "/genie"
        }
        className="fixed bottom-20 right-4 z-20 inline-flex h-12 items-center gap-2 rounded-full bg-[var(--ink)] px-5 text-sm font-semibold text-white transition-transform hover:scale-[1.02] lg:bottom-6 lg:right-6"
        style={{ boxShadow: "var(--shadow-float)" }}
      >
        <Sparkles className="h-4 w-4 text-[var(--brand-tint)]" />
        Ask Genie
      </Link>
    </div>
  );
}
