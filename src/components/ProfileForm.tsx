"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ALLERGENS, CITIES } from "@/domain/constants";
import type { ApiProfile } from "./types";
import { cn } from "@/lib/utils";

const DIET_OPTIONS = [
  { id: "veg", label: "Veg", hint: "Vegetarian only" },
  { id: "jain", label: "Jain", hint: "Strict Jain-friendly" },
  { id: "eggetarian", label: "Eggetarian", hint: "Veg and egg" },
  { id: "nonveg", label: "Non-veg", hint: "All dishes" },
] as const;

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
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {/* City */}
      <div>
        <label
          htmlFor="pf-city"
          className="mb-1.5 block text-sm font-semibold text-[var(--ink)]"
        >
          City <span className="text-[var(--error)]">*</span>
        </label>
        <select
          id="pf-city"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="h-11 w-full rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-base text-[var(--ink)]"
        >
          <option value="">Select your city</option>
          {CITIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Address */}
      <div>
        <label
          htmlFor="pf-address"
          className="mb-1.5 block text-sm font-semibold text-[var(--ink)]"
        >
          Delivery address
        </label>
        <input
          id="pf-address"
          type="text"
          value={addressText}
          onChange={(e) => setAddressText(e.target.value)}
          placeholder="Optional — defaults to city centre"
          className="h-11 w-full rounded-[10px] border border-[var(--line)] px-3 text-base text-[var(--ink)]"
        />
      </div>

      {/* Diet */}
      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-[var(--ink)]">
          Diet <span className="text-[var(--error)]">*</span>
        </legend>
        <div className="grid grid-cols-2 gap-3">
          {DIET_OPTIONS.map((opt) => {
            const selected = diet === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDiet(opt.id)}
                aria-pressed={selected}
                className={cn(
                  "flex min-h-[60px] flex-col items-start justify-center rounded-xl border px-3.5 py-2.5 text-left transition-colors",
                  selected
                    ? "border-[var(--brand)] bg-[var(--brand-tint)]"
                    : "border-[var(--line)] bg-[var(--surface)] hover:bg-[var(--surface-warm)]",
                )}
              >
                <span className="text-sm font-semibold text-[var(--ink)]">
                  {opt.label}
                </span>
                <span className="text-xs text-[var(--ink-muted)]">{opt.hint}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      {/* Allergens */}
      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-[var(--ink)]">
          Allergens to block (optional)
        </legend>
        <div className="flex flex-wrap gap-2">
          {ALLERGENS.map((allergen) => {
            const selected = allergens.includes(allergen);
            return (
              <button
                key={allergen}
                type="button"
                onClick={() => toggleAllergen(allergen)}
                aria-pressed={selected}
                className={cn(
                  "inline-flex h-10 items-center rounded-full border px-4 text-sm font-medium transition-colors",
                  selected
                    ? "border-[var(--brand)] bg-[var(--brand-tint)] text-[var(--brand)]"
                    : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-warm)]",
                )}
              >
                {allergen.replace("_", " ")}
              </button>
            );
          })}
        </div>
        <div className="mt-3">
          <label
            htmlFor="pf-other"
            className="mb-1 block text-xs font-medium text-[var(--ink-muted)]"
          >
            Other ingredients to avoid (comma separated)
          </label>
          <input
            id="pf-other"
            type="text"
            value={otherTerms}
            onChange={(e) => setOtherTerms(e.target.value)}
            placeholder="e.g. sesame, mushroom"
            className="h-11 w-full rounded-[10px] border border-[var(--line)] px-3 text-sm text-[var(--ink)]"
          />
        </div>
      </fieldset>

      {/* Budget */}
      <div>
        <label
          htmlFor="pf-budget"
          className="mb-1.5 block text-sm font-semibold text-[var(--ink)]"
        >
          Default budget (₹, optional)
        </label>
        <input
          id="pf-budget"
          type="number"
          min={1}
          step={1}
          value={budget}
          onChange={(e) => setBudget(e.target.value)}
          placeholder="e.g. 500"
          className="h-11 w-full rounded-[10px] border border-[var(--line)] px-3 text-base tabular-nums text-[var(--ink)]"
        />
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-[var(--error-tint)] px-3 py-2.5 text-sm font-medium text-[var(--error)]"
        >
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={saving}
        className="flex h-11 w-full items-center justify-center rounded-[10px] bg-[var(--brand)] text-base font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] disabled:bg-[var(--brand-disabled)]"
      >
        {saving
          ? "Saving..."
          : mode === "onboarding"
            ? "Save and continue"
            : "Save profile"}
      </button>
    </form>
  );
}
