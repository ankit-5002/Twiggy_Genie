"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, SlidersHorizontal } from "lucide-react";
import type { FilterSortMode, VegFilterMode } from "./FilterModal";
import { cn } from "@/lib/utils";

const SORT_OPTIONS: { value: FilterSortMode; label: string }[] = [
  { value: "relevance", label: "Relevance" },
  { value: "rating", label: "Top rated" },
  { value: "eta", label: "Fastest delivery" },
  { value: "price_asc", label: "Lowest cost" },
  { value: "price_desc", label: "Cost: High to Low" },
];

function VegGlyph({ active }: { active: boolean }) {
  return (
    <span
      className={cn(
        "flex h-5 w-5 items-center justify-center rounded-[5px] border-2 bg-[var(--surface)] transition-colors",
        active ? "border-[var(--veg)]" : "border-[var(--veg)]",
      )}
      style={{ boxShadow: "var(--shadow-card)" }}
    >
      <span className="h-2.5 w-2.5 rounded-full bg-[var(--veg)]" />
    </span>
  );
}

function NonVegGlyph() {
  return (
    <span
      className="flex h-5 w-5 items-center justify-center rounded-[5px] border-2 border-red-600 bg-[var(--surface)]"
      style={{ boxShadow: "var(--shadow-card)" }}
    >
      <svg
        viewBox="0 0 12 12"
        className="h-2.5 w-2.5 fill-red-600"
        aria-hidden="true"
      >
        <path d="M6 1.5 11 10H1L6 1.5Z" />
      </svg>
    </span>
  );
}

export function RestaurantFilterBar({
  activeFilterCount,
  sortBy,
  vegMode,
  profileDiet,
  onOpenFilters,
  onChangeSort,
  onChangeVegMode,
}: {
  activeFilterCount: number;
  sortBy: FilterSortMode;
  vegMode: VegFilterMode;
  profileDiet: string;
  onOpenFilters: () => void;
  onChangeSort: (next: FilterSortMode) => void;
  onChangeVegMode: (next: VegFilterMode) => void;
}) {
  const [sortOpen, setSortOpen] = useState(false);
  const sortMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!sortOpen) return;
    function onDocClick(e: MouseEvent) {
      if (sortMenuRef.current && !sortMenuRef.current.contains(e.target as Node)) {
        setSortOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [sortOpen]);

  const currentSortLabel =
    sortBy === "relevance"
      ? "Sort by"
      : SORT_OPTIONS.find((o) => o.value === sortBy)?.label ?? "Sort by";

  const isStrictlyVeg = profileDiet === "veg" || profileDiet === "jain";
  const vegOn = vegMode === "veg";
  const nonVegOn = vegMode === "nonveg";

  return (
    <div className="flex flex-wrap items-center gap-2.5">
      {/* Filter Modal Trigger */}
      <button
        type="button"
        onClick={onOpenFilters}
        className={cn(
          "inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-xs font-semibold transition-all sm:text-sm",
          activeFilterCount > 0
            ? "border-[var(--ink)] bg-[var(--ink)] text-white"
            : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--brand)]",
        )}
        style={{ boxShadow: "var(--shadow-card)" }}
      >
        <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
        <span>Filter</span>
        {activeFilterCount > 0 && (
          <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white px-1.5 text-[11px] font-bold text-[var(--ink)]">
            {activeFilterCount}
          </span>
        )}
      </button>

      {/* Sort By Dropdown */}
      <div ref={sortMenuRef} className="relative">
        <button
          type="button"
          onClick={() => setSortOpen((v) => !v)}
          aria-expanded={sortOpen}
          aria-haspopup="listbox"
          className={cn(
            "inline-flex h-10 shrink-0 items-center gap-2 rounded-full border px-4 text-xs font-semibold transition-all sm:text-sm",
            sortBy !== "relevance"
              ? "border-[var(--ink)] bg-[var(--ink)] text-white"
              : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--brand)]",
          )}
          style={{ boxShadow: "var(--shadow-card)" }}
        >
          <span>{currentSortLabel}</span>
          <ChevronDown
            className={cn(
              "h-4 w-4 shrink-0 transition-transform duration-200",
              sortOpen && "rotate-180",
            )}
          />
        </button>

        {sortOpen && (
          <div
            role="listbox"
            aria-label="Sort restaurants"
            className="absolute left-0 top-12 z-30 w-48 overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-1.5"
            style={{ boxShadow: "var(--shadow-float)" }}
          >
            {SORT_OPTIONS.map((opt) => {
              const selected = sortBy === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onChangeSort(opt.value);
                    setSortOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors sm:text-sm",
                    selected
                      ? "bg-[var(--brand-tint)] text-[var(--brand-cta)]"
                      : "text-[var(--ink)] hover:bg-[var(--surface-warm)]",
                  )}
                >
                  <span>{opt.label}</span>
                  {selected && <Check className="h-4 w-4 shrink-0" />}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Pure Veg Icon Toggle Switch Pill */}
      <button
        type="button"
        onClick={() => onChangeVegMode(vegOn ? "all" : "veg")}
        aria-pressed={vegOn}
        aria-label="Toggle Pure Veg filter"
        title="Pure Veg"
        className={cn(
          "inline-flex h-10 shrink-0 items-center justify-center rounded-full border px-3 transition-colors",
          vegOn
            ? "border-[var(--veg)] bg-[var(--success-tint)]"
            : "border-[var(--line)] bg-[var(--surface)] hover:border-[var(--veg)]",
        )}
        style={{ boxShadow: "var(--shadow-card)" }}
      >
        <span
          className={cn(
            "relative inline-flex h-3 w-10 items-center rounded-full transition-colors",
            vegOn ? "bg-[var(--veg)]/30" : "bg-stone-200",
          )}
        >
          <span
            className={cn(
              "absolute transition-transform duration-200",
              vegOn ? "translate-x-5" : "translate-x-0",
            )}
          >
            <VegGlyph active={vegOn} />
          </span>
        </span>
      </button>

      {/* Non-Veg Icon Toggle Switch Pill (safely disabled for veg/jain profiles) */}
      <button
        type="button"
        disabled={isStrictlyVeg}
        onClick={() => onChangeVegMode(nonVegOn ? "all" : "nonveg")}
        aria-pressed={nonVegOn}
        aria-label="Toggle Non-Veg filter"
        title={
          isStrictlyVeg
            ? `Non-veg is hidden by your ${profileDiet} diet profile`
            : "Non-Veg"
        }
        className={cn(
          "inline-flex h-10 shrink-0 items-center justify-center rounded-full border px-3 transition-colors",
          isStrictlyVeg && "cursor-not-allowed opacity-45",
          nonVegOn
            ? "border-red-600 bg-[var(--error-tint)]"
            : "border-[var(--line)] bg-[var(--surface)] hover:border-red-600",
        )}
        style={{ boxShadow: "var(--shadow-card)" }}
      >
        <span
          className={cn(
            "relative inline-flex h-3 w-10 items-center rounded-full transition-colors",
            nonVegOn ? "bg-red-600/30" : "bg-stone-200",
          )}
        >
          <span
            className={cn(
              "absolute transition-transform duration-200",
              nonVegOn ? "translate-x-5" : "translate-x-0",
            )}
          >
            <NonVegGlyph />
          </span>
        </span>
      </button>
    </div>
  );
}
