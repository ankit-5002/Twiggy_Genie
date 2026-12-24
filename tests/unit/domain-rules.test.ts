import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ALLERGENS,
  CITIES,
  DIETS,
  ERROR_CODES,
  type Allergen,
  type Diet,
  type VegType,
} from "@/domain/constants";
import {
  checkDish,
  mergeAvoidAllergens,
  normalizeAllergen,
  normalizeAllergenList,
  normalizeCity,
  normalizeDiet,
  normalizeSearchQuery,
} from "@/domain/rules";

interface RawDish {
  id: string;
  name: string;
  veg_type: VegType;
  jain_friendly: boolean;
  allergens: string[];
}

function loadDishes(): RawDish[] {
  const filePath = path.resolve(process.cwd(), "data/dishes.json");
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as RawDish[];
}

// Independent brute-force predicate for exhaustive comparison
function bruteForceAllows(
  dish: RawDish,
  diet: Diet,
  allergens: readonly Allergen[],
): boolean {
  if (diet === "veg" && dish.veg_type !== "veg") return false;
  if (diet === "jain" && !(dish.veg_type === "veg" && dish.jain_friendly)) {
    return false;
  }
  if (diet === "eggetarian" && dish.veg_type === "nonveg") return false;

  for (const a of allergens) {
    if (dish.allergens.includes(a)) return false;
  }
  return true;
}

describe("domain constants", () => {
  it("exports the exact diets, allergens, cities, and TRD error codes", () => {
    expect(DIETS).toEqual(["veg", "jain", "eggetarian", "nonveg"]);
    expect(ALLERGENS).toEqual([
      "dairy",
      "gluten",
      "soy",
      "peanut",
      "tree_nut",
      "egg",
      "shellfish",
    ]);
    expect(CITIES).toEqual([
      "Bengaluru",
      "Mumbai",
      "Delhi",
      "Hyderabad",
      "Chennai",
      "Pune",
    ]);
    expect(ERROR_CODES).toContain("ALLERGEN_CONFLICT");
    expect(ERROR_CODES).toContain("CONFIRMATION_USED");
    expect(ERROR_CODES).toContain("HIGH_VALUE_ACK_REQUIRED");
    expect(ERROR_CODES).toContain("OVER_LIMIT_ACK_REQUIRED");
    expect(ERROR_CODES.length).toBe(18);
  });
});

describe("alias normalisation", () => {
  const allergenCases: [string, Allergen][] = [
    ["peanut", "peanut"],
    ["peanuts", "peanut"],
    ["Groundnut", "peanut"],
    ["moongfali", "peanut"],
    ["mungfali", "peanut"],
    ["TREE NUT", "tree_nut"],
    ["tree-nuts", "tree_nut"],
    ["kaju", "tree_nut"],
    ["badam", "tree_nut"],
    ["cashew", "tree_nut"],
    ["almond", "tree_nut"],
    ["pista", "tree_nut"],
    ["anda", "egg"],
    ["ande", "egg"],
    ["eggs", "egg"],
    ["doodh", "dairy"],
    ["milk", "dairy"],
    ["lactose", "dairy"],
    ["dahi", "dairy"],
    ["maida", "gluten"],
    ["gehun", "gluten"],
    ["wheat", "gluten"],
    ["atta", "gluten"],
    ["soya", "soy"],
    ["soybean", "soy"],
    ["tofu", "soy"],
    ["jhinga", "shellfish"],
    ["prawns", "shellfish"],
    ["shrimp", "shellfish"],
    ["crab", "shellfish"],
    ["shell fish", "shellfish"],
  ];

  it.each(allergenCases)("normalizes allergen %j -> %j", (raw, expected) => {
    expect(normalizeAllergen(raw)).toEqual({
      kind: "allergen",
      value: expected,
    });
  });

  it("keeps unknown allergen words as custom avoid-terms without throwing", () => {
    expect(normalizeAllergen("  Sesame Seeds  ")).toEqual({
      kind: "custom_term",
      value: "sesame seeds",
    });
    expect(normalizeAllergen("mushroom")).toEqual({
      kind: "custom_term",
      value: "mushroom",
    });
    expect(normalizeAllergen("   ")).toEqual({ kind: "empty" });
  });

  it("normalizes and deduplicates mixed allergen lists", () => {
    expect(
      normalizeAllergenList([
        "moongfali",
        "peanuts",
        "kaju",
        "Mushroom",
        "mushroom",
        "   ",
      ]),
    ).toEqual({
      allergens: ["peanut", "tree_nut"],
      avoidTerms: ["mushroom"],
    });
  });

  it("normalizes diet aliases", () => {
    expect(normalizeDiet("vegetarian")).toBe("veg");
    expect(normalizeDiet("PURE VEG")).toBe("veg");
    expect(normalizeDiet("jain")).toBe("jain");
    expect(normalizeDiet("eggetarian")).toBe("eggetarian");
    expect(normalizeDiet("ovo")).toBe("eggetarian");
    expect(normalizeDiet("non-veg")).toBe("nonveg");
    expect(normalizeDiet("non veg")).toBe("nonveg");
    expect(normalizeDiet("pescatarian")).toBeNull();
  });

  it("normalizes city aliases", () => {
    expect(normalizeCity("Bangalore")).toBe("Bengaluru");
    expect(normalizeCity("blr")).toBe("Bengaluru");
    expect(normalizeCity("bombay")).toBe("Mumbai");
    expect(normalizeCity("new delhi")).toBe("Delhi");
    expect(normalizeCity("HYD")).toBe("Hyderabad");
    expect(normalizeCity("madras")).toBe("Chennai");
    expect(normalizeCity("poona")).toBe("Pune");
    expect(normalizeCity("Kolkata")).toBeNull();
  });

  it("normalizes Hinglish dish query aliases", () => {
    expect(normalizeSearchQuery("Murgh Biryani")).toBe("chicken biryani");
    expect(normalizeSearchQuery("jhinga")).toBe("prawn");
    expect(normalizeSearchQuery("anda fried rice")).toBe("egg fried rice");
    expect(normalizeSearchQuery("")).toBe("");
  });
});

describe("checkDish exhaustive & trap tests", () => {
  it("matches brute-force predicate for all 3,000 dishes x 4 diets x 7 allergens", () => {
    const dishes = loadDishes();
    expect(dishes.length).toBe(3000);

    let checks = 0;
    for (const dish of dishes) {
      const mapped = {
        name: dish.name,
        vegType: dish.veg_type,
        jainFriendly: dish.jain_friendly,
        allergens: dish.allergens,
      };
      for (const diet of DIETS) {
        for (const allergen of ALLERGENS) {
          const actual = checkDish(mapped, { diet, allergens: [allergen] });
          const expectedOk = bruteForceAllows(dish, diet, [allergen]);
          expect(
            actual.ok,
            `Mismatch for ${dish.id} (${dish.name}) diet=${diet} allergen=${allergen}`,
          ).toBe(expectedOk);
          if (!expectedOk) {
            expect(actual.violations.length).toBeGreaterThan(0);
          } else {
            expect(actual.violations).toEqual([]);
          }
          checks += 1;
        }
      }
    }
    expect(checks).toBe(3000 * 4 * 7);
  });

  it("blocks Chicken Kathi Roll for a nonveg user with egg allergy", () => {
    const dishes = loadDishes();
    const roll = dishes.find((d) => d.name.includes("Chicken Kathi Roll"));
    expect(roll).toBeDefined();
    expect(roll?.allergens).toContain("egg");

    const res = checkDish(
      {
        name: roll!.name,
        vegType: roll!.veg_type,
        jainFriendly: roll!.jain_friendly,
        allergens: roll!.allergens,
      },
      { diet: "nonveg", allergens: ["anda"] },
    );
    expect(res.ok).toBe(false);
    expect(res.violations).toContainEqual({ kind: "allergen", value: "egg" });
  });

  it("blocks egg dishes for veg and jain users, and non-jain veg dishes for jain", () => {
    const eggDish = {
      name: "Egg Fried Rice",
      vegType: "egg" as const,
      jainFriendly: false,
      allergens: ["egg", "soy"],
    };
    expect(checkDish(eggDish, { diet: "veg", allergens: [] }).ok).toBe(false);
    expect(checkDish(eggDish, { diet: "jain", allergens: [] }).ok).toBe(false);
    expect(checkDish(eggDish, { diet: "eggetarian", allergens: [] }).ok).toBe(
      true,
    );

    const nonJainVeg = {
      name: "Mysore Masala Dosa",
      vegType: "veg" as const,
      jainFriendly: false,
      allergens: [],
    };
    expect(checkDish(nonJainVeg, { diet: "veg", allergens: [] }).ok).toBe(true);
    const jainRes = checkDish(nonJainVeg, { diet: "jain", allergens: [] });
    expect(jainRes.ok).toBe(false);
    expect(jainRes.violations).toContainEqual({
      kind: "diet",
      value: "not_jain_friendly",
    });
  });

  it("applies custom avoid-terms and request-level avoid_allergens", () => {
    const merged = mergeAvoidAllergens(["dairy"], ["moongfali", "paneer"]);
    expect(merged).toEqual({
      allergens: ["dairy", "peanut"],
      avoidTerms: ["paneer"],
    });

    const res = checkDish(
      {
        name: "Paneer Butter Masala",
        vegType: "veg",
        jainFriendly: false,
        allergens: ["dairy"],
      },
      { diet: "veg", allergens: merged.allergens, avoidTerms: merged.avoidTerms },
    );
    expect(res.ok).toBe(false);
    expect(res.violations).toContainEqual({ kind: "allergen", value: "dairy" });
    expect(res.violations).toContainEqual({
      kind: "custom_term",
      value: "paneer",
    });
  });
});
