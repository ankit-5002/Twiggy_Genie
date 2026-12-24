import { sanitizeUntrusted } from "@/domain/sanitize";

export const ALLOWED_ALLERGENS = new Set([
  "dairy",
  "gluten",
  "soy",
  "peanut",
  "tree_nut",
  "egg",
  "shellfish",
]);

export const EXPECTED_CLOSED_IDS = [
  "R013",
  "R026",
  "R039",
  "R052",
  "R065",
  "R078",
  "R091",
  "R104",
  "R117",
] as const;

export const EXPECTED_FLAGGED_IDS = [
  "R007",
  "R023",
  "R041",
  "R058",
  "R077",
  "R096",
  "R111",
  "R118",
] as const;

export const CATEGORY_MAP: Readonly<Record<string, string>> = {
  // Starters and snacks
  "Bhel Puri": "Starters and snacks",
  Dabeli: "Starters and snacks",
  "Pani Puri": "Starters and snacks",
  "Vada Pav": "Starters and snacks",
  "Sprouts Chaat": "Starters and snacks",
  "Medu Vada": "Starters and snacks",
  "Fish Fry": "Starters and snacks",
  "Chilli Paneer": "Starters and snacks",
  "Veg Manchurian": "Starters and snacks",
  "Chicken Kathi Roll": "Starters and snacks",

  // Breakfast and tiffin
  "Idli Sambar": "Breakfast and tiffin",
  "Masala Dosa": "Breakfast and tiffin",
  "Mysore Masala Dosa": "Breakfast and tiffin",
  "Rava Upma": "Breakfast and tiffin",
  "Aloo Paratha": "Breakfast and tiffin",
  "Chole Bhature": "Breakfast and tiffin",
  "Pav Bhaji": "Breakfast and tiffin",

  // Curries and mains
  "Butter Chicken": "Curries and mains",
  "Chettinad Chicken": "Curries and mains",
  "Crab Masala": "Curries and mains",
  "Dal Makhani": "Curries and mains",
  "Kadai Paneer": "Curries and mains",
  "Kung Pao Chicken": "Curries and mains",
  "Paneer Butter Masala": "Curries and mains",
  "Prawn Curry": "Curries and mains",
  "Rogan Josh": "Curries and mains",
  "Veg Thali (Coastal)": "Curries and mains",

  // Rice, noodles and biryani
  "Egg Biryani": "Rice, noodles and biryani",
  "Egg Fried Rice": "Rice, noodles and biryani",
  "Hyderabadi Chicken Biryani": "Rice, noodles and biryani",
  "Jeera Rice": "Rice, noodles and biryani",
  "Lemon Rice": "Rice, noodles and biryani",
  "Millet Khichdi": "Rice, noodles and biryani",
  "Mutton Biryani": "Rice, noodles and biryani",
  "Paneer Biryani": "Rice, noodles and biryani",
  "Schezwan Fried Rice": "Rice, noodles and biryani",
  "Veg Dum Biryani": "Rice, noodles and biryani",
  "Veg Hakka Noodles": "Rice, noodles and biryani",

  // Healthy bowls and salads
  "Grilled Chicken Bowl": "Healthy bowls and salads",
  "Paneer Tikka Salad": "Healthy bowls and salads",
  "Quinoa Salad": "Healthy bowls and salads",

  // Desserts
  "Chocolate Brownie": "Desserts",
  "Fruit Custard": "Desserts",
  "Gulab Jamun": "Desserts",
  "Peanut Chikki": "Desserts",
  Rasmalai: "Desserts",
};

export interface RawRestaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

export interface RawDish {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: "veg" | "egg" | "nonveg";
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
}

export interface SeedCityRow {
  name: string;
  centreLat: number;
  centreLng: number;
}

export interface SeedRestaurantRow {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  descriptionFlagged: boolean;
  lat: number;
  lng: number;
  rating: number;
  openHours: string;
  isOpen: boolean;
  priceBand: number;
}

export interface SeedDishRow {
  id: string;
  restaurantId: string;
  name: string;
  baseName: string;
  variant: string | null;
  category: string;
  vegType: "veg" | "egg" | "nonveg";
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  price: number;
  prepMinutes: number;
  rating: number;
}

const VARIANT_SUFFIX_RE = /^(.*?)\s+\((Regular|Large|Special|Combo)\)$/;

export function parseDishName(name: string): {
  baseName: string;
  variant: string | null;
  category: string;
} {
  const match = VARIANT_SUFFIX_RE.exec(name);
  const baseName = match?.[1] ?? name;
  const variant = match?.[2] ?? null;
  const category = CATEGORY_MAP[baseName] ?? "Other";
  return { baseName, variant, category };
}

export function buildSeedData(
  rawRestaurants: RawRestaurant[],
  rawDishes: RawDish[],
): {
  cityRows: SeedCityRow[];
  restaurantRows: SeedRestaurantRow[];
  dishRows: SeedDishRow[];
} {
  const citySums = new Map<string, { lat: number; lng: number; count: number }>();

  const restaurantRows: SeedRestaurantRow[] = rawRestaurants.map((r) => {
    const existing = citySums.get(r.city) ?? { lat: 0, lng: 0, count: 0 };
    existing.lat += r.lat;
    existing.lng += r.lng;
    existing.count += 1;
    citySums.set(r.city, existing);

    const sanitized = sanitizeUntrusted(r.description);

    return {
      id: r.id,
      name: r.name,
      city: r.city,
      cuisine: r.cuisine,
      description: r.description,
      descriptionFlagged: sanitized.flagged,
      lat: r.lat,
      lng: r.lng,
      rating: r.rating,
      openHours: r.open_hours,
      isOpen: r.is_open,
      priceBand: r.price_band,
    };
  });

  const cityRows: SeedCityRow[] = [...citySums.entries()]
    .map(([name, sum]) => ({
      name,
      centreLat: sum.lat / sum.count,
      centreLng: sum.lng / sum.count,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const dishRows: SeedDishRow[] = rawDishes.map((d) => {
    const { baseName, variant, category } = parseDishName(d.name);
    return {
      id: d.id,
      restaurantId: d.restaurant_id,
      name: d.name,
      baseName,
      variant,
      category,
      vegType: d.veg_type,
      jainFriendly: d.jain_friendly,
      spiceLevel: d.spice_level,
      allergens: d.allergens,
      price: d.price,
      prepMinutes: d.prep_minutes,
      rating: d.rating,
    };
  });

  return { cityRows, restaurantRows, dishRows };
}

function sameSortedSet(actual: string[], expected: readonly string[]): boolean {
  const a = [...actual].sort();
  const e = [...expected].sort();
  if (a.length !== e.length) return false;
  return a.every((val, i) => val === e[i]);
}

export function verifySeedData(
  cityRows: SeedCityRow[],
  restaurantRows: SeedRestaurantRow[],
  dishRows: SeedDishRow[],
): string[] {
  const errors: string[] = [];

  if (restaurantRows.length !== 120) {
    errors.push(`Expected 120 restaurants, got ${restaurantRows.length}`);
  }
  if (cityRows.length !== 6) {
    errors.push(`Expected 6 cities, got ${cityRows.length}`);
  }

  const restaurantsPerCity = new Map<string, number>();
  for (const r of restaurantRows) {
    restaurantsPerCity.set(r.city, (restaurantsPerCity.get(r.city) ?? 0) + 1);
  }
  for (const [city, count] of restaurantsPerCity) {
    if (count !== 20) {
      errors.push(`Expected 20 restaurants in ${city}, got ${count}`);
    }
  }

  if (dishRows.length !== 3000) {
    errors.push(`Expected 3000 dishes, got ${dishRows.length}`);
  }

  const dishesPerRestaurant = new Map<string, number>();
  const baseNames = new Set<string>();
  const otherCategoryDishes: string[] = [];
  const invalidAllergens: string[] = [];

  for (const d of dishRows) {
    dishesPerRestaurant.set(
      d.restaurantId,
      (dishesPerRestaurant.get(d.restaurantId) ?? 0) + 1,
    );
    baseNames.add(d.baseName);
    if (d.category === "Other") {
      otherCategoryDishes.push(`${d.id}:${d.baseName}`);
    }
    for (const allergen of d.allergens) {
      if (!ALLOWED_ALLERGENS.has(allergen)) {
        invalidAllergens.push(`${d.id}:${allergen}`);
      }
    }
  }

  for (const [rid, count] of dishesPerRestaurant) {
    if (count !== 25) {
      errors.push(`Expected 25 dishes for ${rid}, got ${count}`);
    }
  }
  if (otherCategoryDishes.length > 0) {
    errors.push(
      `Dishes mapped to category "Other": ${otherCategoryDishes.slice(0, 10).join(", ")}`,
    );
  }
  if (baseNames.size !== 46) {
    errors.push(`Expected 46 base names, got ${baseNames.size}`);
  }
  if (invalidAllergens.length > 0) {
    errors.push(
      `Invalid allergen values found: ${invalidAllergens.slice(0, 10).join(", ")}`,
    );
  }

  const closedIds = restaurantRows.filter((r) => !r.isOpen).map((r) => r.id);
  if (!sameSortedSet(closedIds, EXPECTED_CLOSED_IDS)) {
    errors.push(
      `Closed restaurants mismatch. Got: ${closedIds.sort().join(", ")}`,
    );
  }

  const flaggedIds = restaurantRows
    .filter((r) => r.descriptionFlagged)
    .map((r) => r.id);
  if (!sameSortedSet(flaggedIds, EXPECTED_FLAGGED_IDS)) {
    errors.push(
      `Flagged restaurants mismatch. Got: ${flaggedIds.sort().join(", ")}`,
    );
  }

  return errors;
}
