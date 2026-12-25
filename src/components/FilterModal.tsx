"use client";

import React, { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import { PriceCoin } from "./primitives";
import { cn } from "@/lib/utils";

export type FilterSortMode =
  | "relevance"
  | "eta"
  | "rating"
  | "price_asc"
  | "price_desc";

export type VegFilterMode = "all" | "veg" | "nonveg";

export interface FilterState {
  sortBy: FilterSortMode;
  vegMode: VegFilterMode;
  maxEta: number | null;
  minRating: number | null;
  budgetBand: number | null;
  cuisines: string[];
  showClosed: boolean;
}

type TabKey = "sort" | "veg" | "eta" | "rating" | "budget" | "cuisine";

const TABS: { key: TabKey; label: string }[] = [
  { key: "sort", label: "Sort by" },
  { key: "veg", label: "Veg / Non-Veg" },
  { key: "eta", label: "Delivery ETA" },
  { key: "rating", label: "Ratings" },
  { key: "budget", label: "Budget" },
  { key: "cuisine", label: "Cuisine types" },
];

const BUDGET_OPTIONS: { value: number | null; label: string; hint?: string }[] = [
  { value: null, label: "Any budget" },
  { value: 1, label: "Pocket-friendly", hint: "Budget · ~₹215/dish" },
  { value: 2, label: "Mid-range", hint: "Moderate · ~₹300/dish" },
  { value: 3, label: "Premium", hint: "Premium · ₹325+/dish" },
];

const SORT_OPTIONS: { value: FilterSortMode; label: string }[] = [
  { value: "relevance", label: "Relevance (Default)" },
  { value: "eta", label: "Delivery Time" },
  { value: "rating", label: "Rating" },
  { value: "price_asc", label: "Cost: Low to High" },
  { value: "price_desc", label: "Cost: High to Low" },
];

const VEG_OPTIONS: { value: VegFilterMode; label: string }[] = [
  { value: "all", label: "All safe options" },
  { value: "veg", label: "Pure Veg" },
  { value: "nonveg", label: "Non-Veg" },
];

const ETA_OPTIONS: { value: number | null; label: string }[] = [
  { value: null, label: "Any time" },
  { value: 30, label: "Under 30 mins" },
  { value: 45, label: "Under 45 mins" },
  { value: 60, label: "Under 60 mins" },
];

const RATING_OPTIONS: { value: number | null; label: string }[] = [
  { value: null, label: "Any rating" },
  { value: 4.5, label: "Ratings 4.5+" },
  { value: 4, label: "Ratings 4.0+" },
  { value: 3.5, label: "Ratings 3.5+" },
];

export function FilterModal({
  open,
  value,
  availableCuisines,
  hasClosedRestaurants = false,
  profileDiet,
  onClose,
  onApply,
}: {
  open: boolean;
  value: FilterState;
  availableCuisines: readonly string[];
  hasClosedRestaurants?: boolean;
  profileDiet: string;
  onClose: () => void;
  onApply: (next: FilterState) => void;
}) {
  const [tab, setTab] = useState<TabKey>("sort");
  const [draft, setDraft] = useState<FilterState>(value);
  const [wasOpen, setWasOpen] = useState(open);

  if (open && !wasOpen) {
    setWasOpen(true);
    setDraft(value);
    setTab("sort");
  } else if (!open && wasOpen) {
    setWasOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const isStrictlyVegProfile = profileDiet === "veg" || profileDiet === "jain";

  function toggleCuisine(cuisine: string) {
    setDraft((prev) => {
      const exists = prev.cuisines.includes(cuisine);
      return {
        ...prev,
        cuisines: exists
          ? prev.cuisines.filter((c) => c !== cuisine)
          : [...prev.cuisines, cuisine],
      };
    });
  }

  function clearAll() {
    setDraft({
      sortBy: "relevance",
      vegMode: "all",
      maxEta: null,
      minRating: null,
      budgetBand: null,
      cuisines: [],
      showClosed: false,
    });
  }

  const activeCountByTab: Record<TabKey, number> = {
    sort: draft.sortBy !== "relevance" ? 1 : 0,
    veg: draft.vegMode !== "all" ? 1 : 0,
    eta: draft.maxEta !== null ? 1 : 0,
    rating: draft.minRating !== null ? 1 : 0,
    budget: draft.budgetBand !== null ? 1 : 0,
    cuisine: draft.cuisines.length + (draft.showClosed ? 1 : 0),
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--ink)]/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="filter-modal-title"
    >
      <div
        className="flex w-full max-w-[540px] flex-col overflow-hidden rounded-3xl bg-[var(--surface)]"
        style={{ boxShadow: "var(--shadow-float)" }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--line)] px-6 py-4">
          <h2
            id="filter-modal-title"
            className="text-xl font-extrabold tracking-tight text-[var(--ink)]"
          >
            Filter
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close filters"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-warm)] hover:text-[var(--ink)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 2-Pane Split Body */}
        <div className="flex min-h-[300px] max-h-[60vh]">
          {/* Left Category Tabs */}
          <nav
            aria-label="Filter categories"
            className="w-[180px] shrink-0 border-r border-[var(--line)] py-2 sm:w-[200px]"
          >
            {TABS.map((item) => {
              const active = tab === item.key;
              const count = activeCountByTab[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key)}
                  className={cn(
                    "relative flex w-full items-center justify-between px-5 py-3.5 text-left text-sm transition-colors",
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
                  {count > 0 && (
                    <span className="ml-2 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--brand-tint)] px-1.5 text-[11px] font-bold text-[var(--brand-cta)]">
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Options Pane */}
          <div className="flex-1 overflow-y-auto px-6 py-4">
            {tab === "sort" && (
              <div className="space-y-1">
                <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                  Sort by
                </p>
                {SORT_OPTIONS.map((opt) => {
                  const selected = draft.sortBy === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, sortBy: opt.value }))}
                      className="flex w-full items-center gap-3 rounded-xl py-2.5 text-left text-sm transition-colors hover:text-[var(--brand-cta)]"
                    >
                      <RadioDot selected={selected} />
                      <span className={cn(selected ? "font-bold text-[var(--ink)]" : "text-[var(--ink-muted)]")}>
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {tab === "veg" && (
              <div className="space-y-1">
                <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                  Filter by
                </p>
                {VEG_OPTIONS.map((opt) => {
                  const disabled = opt.value === "nonveg" && isStrictlyVegProfile;
                  const selected = draft.vegMode === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={disabled}
                      onClick={() => setDraft((prev) => ({ ...prev, vegMode: opt.value }))}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-xl py-2.5 text-left text-sm transition-colors",
                        disabled
                          ? "cursor-not-allowed opacity-45"
                          : "hover:text-[var(--brand-cta)]",
                      )}
                    >
                      <RadioDot selected={selected} />
                      <span className={cn(selected ? "font-bold text-[var(--ink)]" : "text-[var(--ink-muted)]")}>
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
                {isStrictlyVegProfile && (
                  <p className="mt-3 rounded-xl bg-[var(--surface-warm)] px-3 py-2 text-xs text-[var(--ink-muted)]">
                    Your profile is set to {profileDiet}, so non-veg dishes are always safely hidden.
                  </p>
                )}
              </div>
            )}

            {tab === "eta" && (
              <div className="space-y-1">
                <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                  Filter by delivery ETA
                </p>
                {ETA_OPTIONS.map((opt) => {
                  const selected = draft.maxEta === opt.value;
                  return (
                    <button
                      key={String(opt.value)}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, maxEta: opt.value }))}
                      className="flex w-full items-center gap-3 rounded-xl py-2.5 text-left text-sm transition-colors hover:text-[var(--brand-cta)]"
                    >
                      <RadioDot selected={selected} />
                      <span className={cn(selected ? "font-bold text-[var(--ink)]" : "text-[var(--ink-muted)]")}>
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {tab === "rating" && (
              <div className="space-y-1">
                <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                  Filter by ratings
                </p>
                {RATING_OPTIONS.map((opt) => {
                  const selected = draft.minRating === opt.value;
                  return (
                    <button
                      key={String(opt.value)}
                      type="button"
                      onClick={() => setDraft((prev) => ({ ...prev, minRating: opt.value }))}
                      className="flex w-full items-center gap-3 rounded-xl py-2.5 text-left text-sm transition-colors hover:text-[var(--brand-cta)]"
                    >
                      <RadioDot selected={selected} />
                      <span className={cn(selected ? "font-bold text-[var(--ink)]" : "text-[var(--ink-muted)]")}>
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {tab === "budget" && (
              <div className="space-y-1">
                <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                  Filter by budget
                </p>
                {BUDGET_OPTIONS.map((opt) => {
                  const selected = draft.budgetBand === opt.value;
                  return (
                    <button
                      key={String(opt.value)}
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, budgetBand: opt.value }))
                      }
                      className="flex w-full items-center gap-3 rounded-xl py-2.5 text-left text-sm transition-colors hover:text-[var(--brand-cta)]"
                    >
                      <RadioDot selected={selected} />
                      {opt.value !== null && (
                        <PriceCoin band={opt.value} showLabel={false} />
                      )}
                      <span className="flex flex-col">
                        <span
                          className={cn(
                            selected
                              ? "font-bold text-[var(--ink)]"
                              : "text-[var(--ink-muted)]",
                          )}
                        >
                          {opt.label}
                        </span>
                        {opt.hint && (
                          <span className="text-[11px] text-[var(--ink-muted)]">
                            {opt.hint}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {tab === "cuisine" && (
              <div className="space-y-1">
                <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                  Cuisine types
                </p>
                {availableCuisines.map((c) => {
                  const checked = draft.cuisines.includes(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => toggleCuisine(c)}
                      className="flex w-full items-center gap-3 rounded-xl py-2.5 text-left text-sm transition-colors hover:text-[var(--brand-cta)]"
                    >
                      <CheckBox checked={checked} />
                      <span className={cn(checked ? "font-bold text-[var(--ink)]" : "text-[var(--ink-muted)]")}>
                        {c}
                      </span>
                    </button>
                  );
                })}

                {hasClosedRestaurants && (
                  <div className="mt-3 border-t border-[var(--line)] pt-3">
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, showClosed: !prev.showClosed }))
                      }
                      className="flex w-full items-center gap-3 rounded-xl py-2 text-left text-sm transition-colors hover:text-[var(--brand-cta)]"
                    >
                      <CheckBox checked={draft.showClosed} />
                      <span className={cn(draft.showClosed ? "font-bold text-[var(--ink)]" : "text-[var(--ink-muted)]")}>
                        Show closed restaurants
                      </span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-[var(--line)] bg-[var(--surface)] px-6 py-4">
          <button
            type="button"
            onClick={clearAll}
            className="text-sm font-bold text-[var(--brand-cta)] transition-colors hover:text-[var(--brand-hover)]"
          >
            Clear Filters
          </button>
          <button
            type="button"
            onClick={() => {
              onApply(draft);
              onClose();
            }}
            className="inline-flex h-10 min-w-[128px] items-center justify-center rounded-xl bg-[var(--brand-cta)] px-6 text-sm font-bold text-white transition-colors hover:bg-[var(--brand-hover)]"
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  );
}

function RadioDot({ selected }: { selected: boolean }) {
  return (
    <span
      className={cn(
        "flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
        selected ? "border-[var(--brand)]" : "border-[var(--ink-muted)]/50",
      )}
    >
      {selected && <span className="h-2.5 w-2.5 rounded-full bg-[var(--brand)]" />}
    </span>
  );
}

function CheckBox({ checked }: { checked: boolean }) {
  return (
    <span
      className={cn(
        "flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-md border-2 transition-colors",
        checked
          ? "border-[var(--brand)] bg-[var(--brand)] text-white"
          : "border-[var(--ink-muted)]/50 bg-[var(--surface)]",
      )}
    >
      {checked && <Check className="h-3 w-3 stroke-[3]" />}
    </span>
  );
}
