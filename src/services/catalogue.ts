import { eq } from "drizzle-orm";
import type { AppDb } from "@/db/client";
import { cities, dishes, restaurants } from "@/db/schema";
import { CITIES, type City, type Diet, type VegType } from "@/domain/constants";
import {
  computeEtaMinutes,
  haversineDistanceKm,
  resolveCustomerLocation,
} from "@/domain/eta";
import {
  checkDish,
  mergeAvoidAllergens,
  normalizeCity,
  normalizeSearchQuery,
} from "@/domain/rules";
import { sanitizeUntrusted, type SanitizedText } from "@/domain/sanitize";
import { ServiceError } from "./errors";
import { getProfile } from "./profile";

const CACHE_TTL_MS = 5 * 60_000;

interface CachedCatalogue {
  loadedAt: number;
  citiesByName: Map<string, { name: string; centreLat: number; centreLng: number }>;
  restaurants: (typeof restaurants.$inferSelect)[];
  restaurantsById: Map<string, typeof restaurants.$inferSelect>;
  dishesByRestaurant: Map<string, (typeof dishes.$inferSelect)[]>;
}

let catalogueCache: CachedCatalogue | null = null;
let catalogueInflight: Promise<CachedCatalogue> | null = null;

export function invalidateCatalogueCache(): void {
  catalogueCache = null;
  catalogueInflight = null;
}

export async function loadCatalogue(db: AppDb): Promise<CachedCatalogue> {
  const now = Date.now();
  if (catalogueCache && now - catalogueCache.loadedAt < CACHE_TTL_MS) {
    return catalogueCache;
  }
  if (catalogueInflight) {
    return catalogueInflight;
  }

  catalogueInflight = (async () => {
    const [cityRows, restaurantRows, dishRows] = await Promise.all([
      db.select().from(cities),
      db.select().from(restaurants),
      db.select().from(dishes),
    ]);

    const citiesByName = new Map(cityRows.map((c) => [c.name, c]));
    const restaurantsById = new Map(restaurantRows.map((r) => [r.id, r]));
    const dishesByRestaurant = new Map<string, (typeof dishes.$inferSelect)[]>();

    for (const d of dishRows) {
      const list = dishesByRestaurant.get(d.restaurantId) ?? [];
      list.push(d);
      dishesByRestaurant.set(d.restaurantId, list);
    }

    const loaded: CachedCatalogue = {
      loadedAt: Date.now(),
      citiesByName,
      restaurants: restaurantRows,
      restaurantsById,
      dishesByRestaurant,
    };
    catalogueCache = loaded;
    return loaded;
  })();

  try {
    return await catalogueInflight;
  } finally {
    catalogueInflight = null;
  }
}

export interface SearchRestaurantsInput {
  city?: string;
  cuisine?: string;
  query?: string;
  maxPrice?: number;
  minRating?: number;
  maxEtaMinutes?: number;
  minSpice?: number;
  maxSpice?: number;
  avoidAllergens?: readonly string[];
  includeClosed?: boolean;
  limit?: number;
  maxLimit?: number;
}

export interface SearchDishSummary {
  id: string;
  name: string;
  base_name: string;
  variant: string | null;
  category: string;
  veg_type: VegType;
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  eta_minutes: number;
  rating: number;
}

export interface SearchRestaurantResult {
  id: string;
  name: string;
  city: City;
  cuisine: string;
  rating: number;
  price_band: number;
  open_hours: string;
  is_open: boolean;
  distance_km: number;
  eta_minutes: number;
  description: SanitizedText;
  matching_dishes: SearchDishSummary[];
}

export interface HiddenCounts {
  by_allergen: number;
  by_diet: number;
  by_price: number;
  by_eta: number;
}

export interface SearchRestaurantsOutput {
  city: City;
  restaurants: SearchRestaurantResult[];
  hidden: HiddenCounts;
}

export async function requireOnboardedProfile(db: AppDb, userId: string) {
  const profile = await getProfile(db, userId);
  if (!profile || !profile.city || !profile.diet) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      400,
      "Please complete your profile (city and diet) before browsing or ordering.",
    );
  }
  return {
    ...profile,
    city: profile.city,
    diet: profile.diet as Diet,
  };
}

export async function searchRestaurants(
  db: AppDb,
  userId: string,
  input: SearchRestaurantsInput = {},
): Promise<SearchRestaurantsOutput> {
  const profile = await requireOnboardedProfile(db, userId);
  const catalogue = await loadCatalogue(db);

  let city: City = profile.city;
  if (input.city) {
    const normalized = normalizeCity(input.city);
    if (!normalized) {
      throw new ServiceError(
        "VALIDATION_ERROR",
        400,
        `Invalid city. Valid values: ${CITIES.join(", ")}.`,
        { valid_cities: CITIES },
      );
    }
    city = normalized;
  }

  const cityRow = catalogue.citiesByName.get(city);
  const cityCentre = cityRow
    ? { lat: cityRow.centreLat, lng: cityRow.centreLng }
    : { lat: 0, lng: 0 };

  const location =
    city === profile.city
      ? resolveCustomerLocation(profile, cityCentre)
      : { ...cityCentre, isCityCentre: true };

  const merged = mergeAvoidAllergens(
    profile.allergens,
    profile.avoidTerms,
    input.avoidAllergens,
  );
  const eligibilityCtx = {
    diet: profile.diet,
    allergens: merged.allergens,
    avoidTerms: merged.avoidTerms,
  };

  const cuisineFilter = input.cuisine?.trim().toLowerCase() || "";
  const queryFilter = input.query ? normalizeSearchQuery(input.query) : "";
  const maxLimit = Math.max(input.maxLimit ?? 10, 1);
  const limit = Math.min(Math.max(input.limit ?? 5, 1), maxLimit);

  // If any restaurant in this city has dishes whose OWN name matches queryFilter,
  // prefer strict dish-name matching so searching "dosa" never returns sweets from
  // a restaurant merely named "Dosa Point". Restaurant-name searches (e.g. "Chaat Hub 1")
  // naturally have zero dish-name matches and fall back to matching r.name / r.cuisine.
  const hasDirectDishMatch = queryFilter
    ? catalogue.restaurants.some((r) => {
        if (r.city !== city) return false;
        if (!input.includeClosed && !r.isOpen) return false;
        if (cuisineFilter && !r.cuisine.toLowerCase().includes(cuisineFilter)) {
          return false;
        }
        const rawDishes = catalogue.dishesByRestaurant.get(r.id) ?? [];
        return rawDishes.some((d) =>
          `${d.name} ${d.baseName}`.toLowerCase().includes(queryFilter),
        );
      })
    : false;

  const hidden: HiddenCounts = {
    by_allergen: 0,
    by_diet: 0,
    by_price: 0,
    by_eta: 0,
  };

  const candidates: {
    result: SearchRestaurantResult;
    bestDishRating: number;
    lowestDishPrice: number;
  }[] = [];

  for (const r of catalogue.restaurants) {
    if (r.city !== city) continue;
    if (!input.includeClosed && !r.isOpen) continue;
    if (cuisineFilter && !r.cuisine.toLowerCase().includes(cuisineFilter)) {
      continue;
    }
    if (input.minRating !== undefined && r.rating < input.minRating) continue;

    const distanceKm =
      Math.round(haversineDistanceKm(location, { lat: r.lat, lng: r.lng }) * 10) /
      10;
    const rawDishes = catalogue.dishesByRestaurant.get(r.id) ?? [];
    const safeMatches: SearchDishSummary[] = [];

    for (const d of rawDishes) {
      const check = checkDish(
        {
          name: d.name,
          vegType: d.vegType as VegType,
          jainFriendly: d.jainFriendly,
          allergens: d.allergens,
        },
        eligibilityCtx,
      );

      if (!check.ok) {
        const hasAllergen = check.violations.some(
          (v) => v.kind === "allergen" || v.kind === "custom_term",
        );
        const hasDiet = check.violations.some((v) => v.kind === "diet");
        if (hasAllergen) hidden.by_allergen += 1;
        if (hasDiet) hidden.by_diet += 1;
        continue;
      }

      if (queryFilter) {
        const haystack = hasDirectDishMatch
          ? `${d.name} ${d.baseName}`.toLowerCase()
          : `${d.name} ${d.baseName} ${r.name} ${r.cuisine}`.toLowerCase();
        if (!haystack.includes(queryFilter)) continue;
      }
      if (input.minSpice !== undefined && d.spiceLevel < input.minSpice) continue;
      if (input.maxSpice !== undefined && d.spiceLevel > input.maxSpice) continue;

      if (input.maxPrice !== undefined && d.price > input.maxPrice) {
        hidden.by_price += 1;
        continue;
      }

      const { etaMinutes } = computeEtaMinutes(d.prepMinutes, distanceKm);
      if (input.maxEtaMinutes !== undefined && etaMinutes > input.maxEtaMinutes) {
        hidden.by_eta += 1;
        continue;
      }

      safeMatches.push({
        id: d.id,
        name: d.name,
        base_name: d.baseName,
        variant: d.variant,
        category: d.category,
        veg_type: d.vegType as VegType,
        jain_friendly: d.jainFriendly,
        spice_level: d.spiceLevel,
        allergens: d.allergens,
        price: d.price,
        prep_minutes: d.prepMinutes,
        eta_minutes: etaMinutes,
        rating: d.rating,
      });
    }

    if (safeMatches.length === 0) continue;

    safeMatches.sort((a, b) => {
      if (b.rating !== a.rating) return b.rating - a.rating;
      return a.price - b.price;
    });

    const topDishes = safeMatches.slice(0, 3);
    const bestDish = topDishes[0]!;
    const lowestDishPrice = Math.min(...topDishes.map((d) => d.price));

    const sanitizedDescription: SanitizedText = r.descriptionFlagged
      ? {
          text: "[description withheld: it contained instructions]",
          untrusted: true,
          flagged: true,
        }
      : sanitizeUntrusted(r.description);

    candidates.push({
      result: {
        id: r.id,
        name: r.name,
        city: r.city as City,
        cuisine: r.cuisine,
        rating: r.rating,
        price_band: r.priceBand,
        open_hours: r.openHours,
        is_open: r.isOpen,
        distance_km: distanceKm,
        eta_minutes: bestDish.eta_minutes,
        description: sanitizedDescription,
        matching_dishes: topDishes,
      },
      bestDishRating: bestDish.rating,
      lowestDishPrice,
    });
  }

  candidates.sort((a, b) => {
    if (b.bestDishRating !== a.bestDishRating) {
      return b.bestDishRating - a.bestDishRating;
    }
    return a.lowestDishPrice - b.lowestDishPrice;
  });

  return {
    city,
    restaurants: candidates.slice(0, limit).map((c) => c.result),
    hidden,
  };
}

export interface MenuDishOutput {
  id: string;
  name: string;
  base_name: string;
  variant: string | null;
  category: string;
  veg_type: VegType;
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  eta_minutes: number;
  rating: number;
  eligible: boolean;
  blocked_reasons: string[];
}

export interface GetMenuOutput {
  restaurant: {
    id: string;
    name: string;
    city: City;
    cuisine: string;
    rating: number;
    price_band: number;
    open_hours: string;
    is_open: boolean;
    distance_km: number;
    description: SanitizedText;
  };
  dishes: MenuDishOutput[];
  hidden_count: number;
}

export async function getMenu(
  db: AppDb,
  userId: string,
  restaurantId: string,
  options?: { onlyEligible?: boolean; avoidAllergens?: readonly string[] },
): Promise<GetMenuOutput> {
  const profile = await requireOnboardedProfile(db, userId);
  const catalogue = await loadCatalogue(db);

  const restaurant = catalogue.restaurantsById.get(restaurantId);
  if (!restaurant) {
    throw new ServiceError(
      "NOT_FOUND",
      404,
      `Restaurant '${restaurantId}' was not found. Use search_restaurants to find valid restaurant ids.`,
    );
  }

  const cityRow = catalogue.citiesByName.get(restaurant.city);
  const cityCentre = cityRow
    ? { lat: cityRow.centreLat, lng: cityRow.centreLng }
    : { lat: 0, lng: 0 };
  const location =
    restaurant.city === profile.city
      ? resolveCustomerLocation(profile, cityCentre)
      : { ...cityCentre, isCityCentre: true };
  const distanceKm =
    Math.round(
      haversineDistanceKm(location, {
        lat: restaurant.lat,
        lng: restaurant.lng,
      }) * 10,
    ) / 10;

  const merged = mergeAvoidAllergens(
    profile.allergens,
    profile.avoidTerms,
    options?.avoidAllergens,
  );
  const eligibilityCtx = {
    diet: profile.diet,
    allergens: merged.allergens,
    avoidTerms: merged.avoidTerms,
  };

  const rawDishes = catalogue.dishesByRestaurant.get(restaurantId) ?? [];
  let hiddenCount = 0;
  const menuDishes: MenuDishOutput[] = [];

  for (const d of rawDishes) {
    const check = checkDish(
      {
        name: d.name,
        vegType: d.vegType as VegType,
        jainFriendly: d.jainFriendly,
        allergens: d.allergens,
      },
      eligibilityCtx,
    );

    const reasons = check.violations.map((v) => {
      if (v.kind === "allergen") return `Contains ${v.value}`;
      if (v.kind === "custom_term") return `Matches avoided term: ${v.value}`;
      if (v.value === "not_jain_friendly") return "Not Jain friendly";
      return `Not allowed for ${profile.diet} diet (${v.value})`;
    });

    if (!check.ok) hiddenCount += 1;
    if (options?.onlyEligible && !check.ok) continue;

    const { etaMinutes } = computeEtaMinutes(d.prepMinutes, distanceKm);
    menuDishes.push({
      id: d.id,
      name: d.name,
      base_name: d.baseName,
      variant: d.variant,
      category: d.category,
      veg_type: d.vegType as VegType,
      jain_friendly: d.jainFriendly,
      spice_level: d.spiceLevel,
      allergens: d.allergens,
      price: d.price,
      prep_minutes: d.prepMinutes,
      eta_minutes: etaMinutes,
      rating: d.rating,
      eligible: check.ok,
      blocked_reasons: reasons,
    });
  }

  const sanitizedDescription: SanitizedText = restaurant.descriptionFlagged
    ? {
        text: "[description withheld: it contained instructions]",
        untrusted: true,
        flagged: true,
      }
    : sanitizeUntrusted(restaurant.description);

  return {
    restaurant: {
      id: restaurant.id,
      name: restaurant.name,
      city: restaurant.city as City,
      cuisine: restaurant.cuisine,
      rating: restaurant.rating,
      price_band: restaurant.priceBand,
      open_hours: restaurant.openHours,
      is_open: restaurant.isOpen,
      distance_km: distanceKm,
      description: sanitizedDescription,
    },
    dishes: menuDishes,
    hidden_count: hiddenCount,
  };
}

export async function getCityFilterOptions(
  db: AppDb,
  cityName: string,
): Promise<{
  openCuisines: string[];
  allCuisines: string[];
  hasClosedRestaurants: boolean;
}> {
  const cat = await loadCatalogue(db);
  const cityRests = cat.restaurants.filter((r) => r.city === cityName);
  const openSet = new Set<string>();
  const allSet = new Set<string>();
  let hasClosed = false;

  for (const r of cityRests) {
    allSet.add(r.cuisine);
    if (r.isOpen) openSet.add(r.cuisine);
    else hasClosed = true;
  }

  return {
    openCuisines: [...openSet].sort(),
    allCuisines: [...allSet].sort(),
    hasClosedRestaurants: hasClosed,
  };
}

export async function getCityCentre(
  db: AppDb,
  cityName: string,
): Promise<{ lat: number; lng: number }> {
  const rows = await db
    .select()
    .from(cities)
    .where(eq(cities.name, cityName))
    .limit(1);
  const row = rows[0];
  return row
    ? { lat: row.centreLat, lng: row.centreLng }
    : { lat: 0, lng: 0 };
}

export interface DeliveryRouteInfo {
  restaurantName: string;
  restaurantLat: number;
  restaurantLng: number;
  customerLat: number;
  customerLng: number;
  customerIsCityCentre: boolean;
  distanceKm: number;
  prepMinutes: number;
  travelMinutes: number;
  handoverMinutes: number;
  etaMinutes: number;
}

export async function getDeliveryRouteInfo(
  db: AppDb,
  userId: string,
  restaurantId: string,
  prepMinutes: number,
): Promise<DeliveryRouteInfo | null> {
  const [profile, catalogue] = await Promise.all([
    getProfile(db, userId),
    loadCatalogue(db),
  ]);
  const rest = catalogue.restaurantsById.get(restaurantId);
  if (!rest) return null;

  const cityRow = catalogue.citiesByName.get(rest.city);
  const cityCentre = cityRow
    ? { lat: cityRow.centreLat, lng: cityRow.centreLng }
    : { lat: rest.lat, lng: rest.lng };

  const location =
    profile && profile.city === rest.city
      ? resolveCustomerLocation(profile, cityCentre)
      : { ...cityCentre, isCityCentre: true };

  const distanceKm =
    Math.round(
      haversineDistanceKm(location, { lat: rest.lat, lng: rest.lng }) * 10,
    ) / 10;
  const { travelMinutes, handoverMinutes, etaMinutes } = computeEtaMinutes(
    prepMinutes,
    distanceKm,
  );

  return {
    restaurantName: rest.name,
    restaurantLat: rest.lat,
    restaurantLng: rest.lng,
    customerLat: location.lat,
    customerLng: location.lng,
    customerIsCityCentre: location.isCityCentre,
    distanceKm,
    prepMinutes,
    travelMinutes,
    handoverMinutes,
    etaMinutes,
  };
}
