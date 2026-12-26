"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import {
  Bean,
  Building2,
  Check,
  ChevronDown,
  Drumstick,
  Egg,
  Home,
  Leaf,
  Loader2,
  LocateFixed,
  MapPin,
  Milk,
  Nut,
  Shell,
  ShieldCheck,
  Sprout,
  Trees,
  Wallet,
  Wheat,
} from "lucide-react";
import { ALLERGENS, CITIES, type Allergen, type City } from "@/domain/constants";
import { isWithinCityBounds } from "@/domain/eta";
import {
  CITY_CENTRES,
  reverseGeocode,
  searchAddresses,
  type GeoSuggestion,
} from "@/lib/geo";
import type { ApiProfile } from "./types";
import { cn } from "@/lib/utils";

const LocationPicker = dynamic(() => import("./LocationPicker"), {
  ssr: false,
  loading: () => (
    <div className="animate-skeleton h-[220px] w-full rounded-xl bg-[var(--surface-warm)]" />
  ),
});

const DIET_OPTIONS = [
  {
    id: "veg",
    label: "Veg",
    hint: "Vegetarian only",
    Icon: Leaf,
    iconBg: "bg-[var(--success-tint)] text-[var(--veg)]",
  },
  {
    id: "jain",
    label: "Jain",
    hint: "Strict Jain-friendly",
    Icon: Sprout,
    iconBg: "bg-[var(--success-tint)] text-[var(--veg)]",
  },
  {
    id: "eggetarian",
    label: "Eggetarian",
    hint: "Veg and egg",
    Icon: Egg,
    iconBg: "bg-[var(--warning-tint)] text-[var(--egg)]",
  },
  {
    id: "nonveg",
    label: "Non-veg",
    hint: "All dishes",
    Icon: Drumstick,
    iconBg: "bg-[var(--error-tint)] text-[var(--nonveg)]",
  },
] as const;

const ALLERGEN_ICONS: Readonly<
  Record<Allergen, React.ComponentType<{ className?: string }>>
> = {
  dairy: Milk,
  gluten: Wheat,
  soy: Bean,
  peanut: Nut,
  tree_nut: Trees,
  egg: Egg,
  shellfish: Shell,
};

const BUDGET_PRESETS = [300, 500, 800, 1200] as const;

export function ProfileForm({
  initial,
  mode,
  onSaved,
}: {
  initial?: ApiProfile | null;
  mode: "onboarding" | "edit";
  onSaved?: (profile: ApiProfile) => void;
}) {
  const router = useRouter();
  const [city, setCity] = useState(initial?.city ?? "");
  const [addressText, setAddressText] = useState(initial?.address_text ?? "");
  const [lat, setLat] = useState<number | null>(initial?.lat ?? null);
  const [lng, setLng] = useState<number | null>(initial?.lng ?? null);
  const [showMap, setShowMap] = useState(false);
  const [suggestions, setSuggestions] = useState<GeoSuggestion[]>([]);
  const [searchingAddr, setSearchingAddr] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [locationHint, setLocationHint] = useState<string | null>(null);
  const skipNextSearchRef = useRef(false);
  const addressBoxRef = useRef<HTMLDivElement | null>(null);

  const [diet, setDiet] = useState(initial?.diet ?? "");
  const [allergens, setAllergens] = useState<string[]>(initial?.allergens ?? []);
  const [otherTerms, setOtherTerms] = useState(
    (initial?.avoid_terms ?? []).join(", "),
  );
  const [budget, setBudget] = useState(
    initial?.budget_default ? String(initial.budget_default) : "",
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Close autocomplete dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        addressBoxRef.current &&
        !addressBoxRef.current.contains(e.target as Node)
      ) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Debounced Photon address autocomplete biased to the selected city
  useEffect(() => {
    if (skipNextSearchRef.current) {
      skipNextSearchRef.current = false;
      return;
    }
    const query = addressText.trim();
    if (query.length < 3 || !showSuggestions) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setSearchingAddr(true);
      const found = await searchAddresses(query, city || null, controller.signal);
      if (!controller.signal.aborted) {
        setSuggestions(found);
        setSearchingAddr(false);
      }
    }, 350);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [addressText, city, showSuggestions]);

  function handleCityChange(nextCity: string) {
    setCity(nextCity);
    setLat(null);
    setLng(null);
    setSuggestions([]);
    setLocationHint(null);
  }

  function handleSelectSuggestion(s: GeoSuggestion) {
    skipNextSearchRef.current = true;
    setAddressText(s.label);
    setLat(Math.round(s.lat * 100_000) / 100_000);
    setLng(Math.round(s.lng * 100_000) / 100_000);
    setShowSuggestions(false);
    setSuggestions([]);
    setLocationHint(null);
    setShowMap(true);
  }

  async function handleMapPick(pickedLat: number, pickedLng: number) {
    if (!isWithinCityBounds({ lat: pickedLat, lng: pickedLng }, cityCentre)) {
      setLocationHint(`Please choose a delivery spot inside ${city || "your selected city"}.`);
      return;
    }
    setLat(pickedLat);
    setLng(pickedLng);
    setLocationHint(null);
    const resolved = await reverseGeocode(pickedLat, pickedLng);
    if (resolved) {
      skipNextSearchRef.current = true;
      setAddressText(resolved);
    }
  }

  function handleUseCurrentLocation() {
    if (!navigator.geolocation) {
      setLocationHint("Location access isn't supported in this browser.");
      return;
    }
    setLocatingGps(true);
    setLocationHint(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const pickedLat = Math.round(pos.coords.latitude * 100_000) / 100_000;
        const pickedLng = Math.round(pos.coords.longitude * 100_000) / 100_000;
        if (city && !isWithinCityBounds({ lat: pickedLat, lng: pickedLng }, cityCentre)) {
          setLocationHint(
            `Your current GPS location is outside ${city}. Switch your city above or pin a spot inside ${city}.`,
          );
          setLocatingGps(false);
          return;
        }
        setLat(pickedLat);
        setLng(pickedLng);
        setShowMap(true);
        const resolved = await reverseGeocode(pickedLat, pickedLng);
        if (resolved) {
          skipNextSearchRef.current = true;
          setAddressText(resolved);
        }
        setLocatingGps(false);
      },
      () => {
        setLocationHint("Couldn't read GPS location. Search or pin manually.");
        setLocatingGps(false);
      },
      { enableHighAccuracy: true, timeout: 8000 },
    );
  }

  const cityCentre =
    city && city in CITY_CENTRES
      ? CITY_CENTRES[city as City]
      : CITY_CENTRES.Bengaluru;
  const mapLat = lat ?? cityCentre.lat;
  const mapLng = lng ?? cityCentre.lng;

  function toggleAllergen(name: string) {
    setAllergens((prev) =>
      prev.includes(name) ? prev.filter((a) => a !== name) : [...prev, name],
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!city) {
      setError("Pick a city to continue.");
      return;
    }
    if (!diet) {
      setError("Choose a diet. We use it to keep you safe.");
      return;
    }
    const parsedBudget = budget.trim() ? Number(budget.trim()) : null;
    if (
      parsedBudget !== null &&
      (!Number.isInteger(parsedBudget) || parsedBudget <= 0)
    ) {
      setError("Enter a number above 0.");
      return;
    }

    const customList = otherTerms
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    setSaving(true);
    try {
      const res = await fetch("/api/me/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          city,
          address_text: addressText.trim() || null,
          lat,
          lng,
          diet,
          allergens: [...allergens, ...customList],
          budget_default: parsedBudget,
        }),
      });
      const json = (await res.json()) as {
        profile?: ApiProfile;
        error?: { message?: string };
      };
      if (!res.ok || !json.profile) {
        setError(json.error?.message ?? "Could not save profile. Try again.");
        return;
      }

      if (onSaved) {
        onSaved(json.profile);
      }
      if (mode === "onboarding") {
        router.push("/home");
        router.refresh();
      }
    } catch {
      setError("Connection error. Your changes were not saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-7" noValidate>
      {/* Section 1: Location & delivery */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
          <MapPin className="h-3.5 w-3.5 text-[var(--brand-cta)]" />
          Location &amp; delivery
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="pf-city"
              className="mb-1.5 block text-sm font-semibold text-[var(--ink)]"
            >
              City <span className="text-[var(--error)]">*</span>
            </label>
            <div className="relative">
              <Building2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
              <select
                id="pf-city"
                value={city}
                onChange={(e) => handleCityChange(e.target.value)}
                className="h-11 w-full appearance-none rounded-xl border border-[var(--line)] bg-[var(--surface-warm)]/35 pl-9 pr-9 text-sm font-medium text-[var(--ink)] transition-colors hover:border-[var(--brand)]/40 focus:border-[var(--brand)] focus:bg-[var(--surface)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/15"
              >
                <option value="">Select your city</option>
                {CITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            </div>
          </div>

          <div ref={addressBoxRef} className="relative">
            <label
              htmlFor="pf-address"
              className="mb-1.5 block text-sm font-semibold text-[var(--ink)]"
            >
              Delivery address
            </label>
            <div className="relative">
              <Home className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
              <input
                id="pf-address"
                type="text"
                autoComplete="off"
                value={addressText}
                onFocus={() => {
                  if (addressText.trim().length >= 3) setShowSuggestions(true);
                }}
                onChange={(e) => {
                  const val = e.target.value;
                  setAddressText(val);
                  if (val.trim().length >= 3) {
                    setShowSuggestions(true);
                  } else {
                    setShowSuggestions(false);
                    setSuggestions([]);
                  }
                }}
                placeholder="Type street or area to search..."
                className="h-11 w-full rounded-xl border border-[var(--line)] bg-[var(--surface-warm)]/35 pl-9 pr-9 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] transition-colors hover:border-[var(--brand)]/40 focus:border-[var(--brand)] focus:bg-[var(--surface)] focus:outline-none focus:ring-2 focus:ring-[var(--brand)]/15"
              />
              {searchingAddr && (
                <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[var(--ink-muted)]" />
              )}
            </div>

            {showSuggestions && suggestions.length > 0 && (
              <ul
                role="listbox"
                className="absolute left-0 right-0 top-full z-30 mt-1.5 max-h-56 overflow-y-auto rounded-xl border border-[var(--line)] bg-[var(--surface)] py-1"
                style={{ boxShadow: "var(--shadow-float)" }}
              >
                {suggestions.map((s, idx) => (
                  <li key={`${s.lat}-${s.lng}-${idx}`}>
                    <button
                      type="button"
                      onClick={() => handleSelectSuggestion(s)}
                      className="flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left text-sm transition-colors hover:bg-[var(--surface-warm)]"
                    >
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--brand-cta)]" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[var(--ink)]">
                          {s.label}
                        </p>
                        {s.sublabel && (
                          <p className="truncate text-[11px] text-[var(--ink-muted)]">
                            {s.sublabel}
                          </p>
                        )}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Location actions & interactive Leaflet map */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={locatingGps}
                onClick={handleUseCurrentLocation}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--ink)] transition-colors hover:border-[var(--brand)]/50 hover:text-[var(--brand-cta)] disabled:opacity-50"
              >
                {locatingGps ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <LocateFixed className="h-3.5 w-3.5 text-[var(--brand-cta)]" />
                )}
                {locatingGps ? "Locating..." : "Use my location"}
              </button>

              <button
                type="button"
                onClick={() => setShowMap((v) => !v)}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors",
                  showMap
                    ? "border-[var(--brand)] bg-[var(--brand-tint)] text-[var(--brand-cta)]"
                    : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--brand)]/50 hover:text-[var(--brand-cta)]",
                )}
              >
                <MapPin className="h-3.5 w-3.5" />
                {showMap ? "Hide map" : "Pin on map"}
              </button>
            </div>

            {lat !== null && lng !== null ? (
              <div className="flex items-center gap-2 text-xs">
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-tint)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--success)]">
                  <Check className="h-3 w-3 stroke-[3]" />
                  Pin saved
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setLat(null);
                    setLng(null);
                  }}
                  className="text-[11px] font-semibold text-[var(--ink-muted)] hover:text-[var(--error)] hover:underline"
                >
                  Clear pin
                </button>
              </div>
            ) : (
              <span className="text-[11px] text-[var(--ink-muted)]">
                Optional — uses city centre for ETA if not pinned
              </span>
            )}
          </div>

          {locationHint && (
            <p className="text-xs font-medium text-[var(--warning)]">
              {locationHint}
            </p>
          )}

          {showMap && (
            <LocationPicker
              lat={mapLat}
              lng={mapLng}
              cityCentreLat={cityCentre.lat}
              cityCentreLng={cityCentre.lng}
              cityName={city || "selected city"}
              zoom={lat !== null ? 15 : 12}
              onPick={(pLat, pLng) => void handleMapPick(pLat, pLng)}
              onOutOfBounds={() =>
                setLocationHint(
                  `Please pick a delivery spot inside ${city || "your selected city"}.`,
                )
              }
            />
          )}
        </div>
      </div>

      {/* Section 2: Food safety rules */}
      <div className="space-y-5 border-t border-[var(--line)] pt-6">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
          <ShieldCheck className="h-3.5 w-3.5 text-[var(--success)]" />
          Food safety rules
        </div>

        {/* Diet */}
        <fieldset>
          <legend className="mb-2.5 text-sm font-semibold text-[var(--ink)]">
            Diet <span className="text-[var(--error)]">*</span>
          </legend>
          <div className="grid grid-cols-2 gap-3">
            {DIET_OPTIONS.map((opt) => {
              const selected = diet === opt.id;
              const DietIcon = opt.Icon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDiet(opt.id)}
                  aria-pressed={selected}
                  className={cn(
                    "group flex min-h-[70px] items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-3 text-left transition-all",
                    selected
                      ? "border-[var(--brand)] bg-[var(--brand-tint)]/75 ring-2 ring-[var(--brand)]/15"
                      : "border-[var(--line)] bg-[var(--surface)] hover:border-[var(--brand)]/40 hover:bg-[var(--surface-warm)]/45",
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className={cn(
                        "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform group-hover:scale-105",
                        selected ? "bg-[var(--surface)] shadow-sm" : opt.iconBg,
                        selected && opt.id === "nonveg"
                          ? "text-[var(--nonveg)]"
                          : selected && opt.id === "eggetarian"
                            ? "text-[var(--egg)]"
                            : selected
                              ? "text-[var(--veg)]"
                              : "",
                      )}
                      aria-hidden="true"
                    >
                      <DietIcon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <span className="block truncate text-sm font-bold text-[var(--ink)]">
                        {opt.label}
                      </span>
                      <span className="block truncate text-xs text-[var(--ink-muted)]">
                        {opt.hint}
                      </span>
                    </div>
                  </div>
                  <span
                    aria-hidden="true"
                    className={cn(
                      "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors",
                      selected
                        ? "border-[var(--brand)] bg-[var(--brand)] text-white"
                        : "border-[var(--line)] bg-[var(--surface)] group-hover:border-[var(--brand)]/50",
                    )}
                  >
                    {selected && <Check className="h-3 w-3 stroke-[3]" />}
                  </span>
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Allergens */}
        <fieldset>
          <legend className="mb-2.5 text-sm font-semibold text-[var(--ink)]">
            Allergens to block{" "}
            <span className="text-xs font-normal text-[var(--ink-muted)]">
              (optional)
            </span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {ALLERGENS.map((allergen) => {
              const selected = allergens.includes(allergen);
              const AllergenIcon = ALLERGEN_ICONS[allergen];
              return (
                <button
                  key={allergen}
                  type="button"
                  onClick={() => toggleAllergen(allergen)}
                  aria-pressed={selected}
                  className={cn(
                    "inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold capitalize transition-all",
                    selected
                      ? "border-[var(--brand)] bg-[var(--brand-tint)] text-[var(--brand-cta)]"
                      : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--brand)]/40 hover:bg-[var(--surface-warm)]",
                  )}
                >
                  <AllergenIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>{allergen.replace("_", " ")}</span>
                  {selected && <Check className="h-3 w-3 stroke-[3]" />}
                </button>
              );
            })}
          </div>
          <div className="mt-3.5">
            <label
              htmlFor="pf-other"
              className="mb-1.5 block text-xs font-semibold text-[var(--ink-muted)]"
            >
              Other ingredients to avoid (comma separated)
            </label>
            <input
              id="pf-other"
              type="text"
              value={otherTerms}
              onChange={(e) => setOtherTerms(e.target.value)}
              placeholder="e.g. sesame, mushroom"
              className="h-11 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--brand)] focus:outline-none"
            />
          </div>
        </fieldset>
      </div>

      {/* Section 3: Budget */}
      <div className="space-y-3 border-t border-[var(--line)] pt-6">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
          <Wallet className="h-3.5 w-3.5 text-[var(--brand-cta)]" />
          Default budget limit
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setBudget("")}
            className={cn(
              "inline-flex h-9 items-center rounded-full border px-3.5 text-xs font-semibold transition-colors",
              budget.trim() === ""
                ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-warm)]",
            )}
          >
            No limit
          </button>
          {BUDGET_PRESETS.map((amt) => {
            const active = budget.trim() === String(amt);
            return (
              <button
                key={amt}
                type="button"
                onClick={() => setBudget(String(amt))}
                className={cn(
                  "inline-flex h-9 items-center rounded-full border px-3.5 font-mono text-xs font-semibold tabular-nums transition-colors",
                  active
                    ? "border-[var(--brand)] bg-[var(--brand-tint)] text-[var(--brand-cta)]"
                    : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-warm)]",
                )}
              >
                ₹{amt}
              </button>
            );
          })}
        </div>
        <div className="max-w-xs">
          <label
            htmlFor="pf-budget"
            className="mb-1 block text-xs font-medium text-[var(--ink-muted)]"
          >
            Or enter a custom limit (₹)
          </label>
          <input
            id="pf-budget"
            type="number"
            min={1}
            step={1}
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            placeholder="e.g. 500"
            className="h-11 w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] px-3 font-mono text-sm tabular-nums text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--brand)] focus:outline-none"
          />
        </div>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-[var(--error-tint)] px-3.5 py-2.5 text-sm font-medium text-[var(--error)]"
        >
          {error}
        </p>
      )}

      <div className="border-t border-[var(--line)] pt-5">
        <button
          type="submit"
          disabled={saving}
          className="flex h-11 w-full items-center justify-center rounded-xl bg-[var(--brand)] text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:bg-[var(--brand-disabled)] disabled:text-[var(--ink-muted)] sm:w-auto sm:min-w-[200px] sm:px-6"
        >
          {saving
            ? "Saving..."
            : mode === "onboarding"
              ? "Save and continue"
              : "Save profile"}
        </button>
      </div>
    </form>
  );
}
