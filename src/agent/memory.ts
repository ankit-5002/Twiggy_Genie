import { desc, eq, inArray } from "drizzle-orm";
import type { AppDb } from "@/db/client";
import { orderItems, orders, restaurants } from "@/db/schema";
import type { Diet, VegType } from "@/domain/constants";
import { checkDish } from "@/domain/rules";
import { loadCatalogue } from "@/services/catalogue";
import { getProfile } from "@/services/profile";

const USUALS_TTL_MS = 2 * 60 * 1000;

interface UsualsCacheEntry {
  cacheKey: string;
  summary: string | null;
  expiresAt: number;
}

const usualsCache = new Map<string, UsualsCacheEntry>();

export function invalidateUsualsCache(userId?: string): void {
  if (userId) usualsCache.delete(userId);
  else usualsCache.clear();
}

export interface UsualOrderCandidate {
  restaurantId: string;
  restaurantName: string;
  restaurantCity: string;
  restaurantIsOpen: boolean;
  dishId: string;
  dishName: string;
  dishVegType: VegType;
  dishJainFriendly: boolean;
  dishAllergens: readonly string[];
  quantity: number;
}

export interface UsualEligibility {
  city: string | null;
  diet: Diet | null;
  allergens: readonly string[];
  avoidTerms: readonly string[];
}

/**
 * Pure helper: pairs (restaurantId, dishId) together so a dish from Restaurant A
 * is never mismatched with Restaurant B, and skips any candidate that violates
 * the user's current city, open-restaurant, diet, or allergen guardrails.
 */
export function pickTopUsualPair(
  candidates: readonly UsualOrderCandidate[],
  eligibility: UsualEligibility,
): string | null {
  if (!eligibility.diet) return null;

  const pairStats = new Map<
    string,
    { dishName: string; restaurantName: string; qty: number }
  >();

  for (const c of candidates) {
    if (!c.restaurantIsOpen) continue;
    if (eligibility.city && c.restaurantCity !== eligibility.city) continue;

    const check = checkDish(
      {
        name: c.dishName,
        vegType: c.dishVegType,
        jainFriendly: c.dishJainFriendly,
        allergens: c.dishAllergens,
      },
      {
        diet: eligibility.diet,
        allergens: eligibility.allergens,
        avoidTerms: eligibility.avoidTerms,
      },
    );
    if (!check.ok) continue;

    const key = `${c.restaurantId}::${c.dishId}`;
    const existing = pairStats.get(key);
    if (existing) {
      existing.qty += c.quantity;
    } else {
      pairStats.set(key, {
        dishName: c.dishName,
        restaurantName: c.restaurantName,
        qty: c.quantity,
      });
    }
  }

  let best: { dishName: string; restaurantName: string; qty: number } | null =
    null;
  for (const entry of pairStats.values()) {
    if (!best || entry.qty > best.qty) {
      best = entry;
    }
  }

  return best ? `${best.dishName} from ${best.restaurantName}` : null;
}

export async function getCustomerUsualsSummary(
  db: AppDb,
  userId: string,
): Promise<string | null> {
  const [profile, catalogue] = await Promise.all([
    getProfile(db, userId),
    loadCatalogue(db),
  ]);

  if (!profile || !profile.diet) {
    return null;
  }

  // Include current profile guardrails in cache key so any diet/allergen/city
  // change invalidates the cached usual immediately (zero stale window).
  const cacheKey = [
    profile.city ?? "",
    profile.diet,
    [...profile.allergens].sort().join(","),
    [...profile.avoidTerms].sort().join(","),
  ].join("|");

  const now = Date.now();
  const cached = usualsCache.get(userId);
  if (cached && cached.cacheKey === cacheKey && cached.expiresAt > now) {
    return cached.summary;
  }

  const recentOrders = await db
    .select({
      id: orders.id,
      restaurantId: orders.restaurantId,
      restaurantName: restaurants.name,
    })
    .from(orders)
    .innerJoin(restaurants, eq(orders.restaurantId, restaurants.id))
    .where(eq(orders.userId, userId))
    .orderBy(desc(orders.createdAt))
    .limit(20);

  if (recentOrders.length === 0) {
    usualsCache.set(userId, {
      cacheKey,
      summary: null,
      expiresAt: now + USUALS_TTL_MS,
    });
    return null;
  }

  const orderById = new Map(recentOrders.map((o) => [o.id, o]));
  const items = await db
    .select({
      orderId: orderItems.orderId,
      dishId: orderItems.dishId,
      dishName: orderItems.dishName,
      quantity: orderItems.quantity,
    })
    .from(orderItems)
    .where(inArray(orderItems.orderId, [...orderById.keys()]));

  const candidates: UsualOrderCandidate[] = [];
  for (const item of items) {
    const order = orderById.get(item.orderId);
    if (!order) continue;
    const rest = catalogue.restaurantsById.get(order.restaurantId);
    if (!rest) continue;
    const dish = catalogue.dishesByRestaurant
      .get(order.restaurantId)
      ?.find((d) => d.id === item.dishId);
    if (!dish) continue;

    candidates.push({
      restaurantId: rest.id,
      restaurantName: rest.name,
      restaurantCity: rest.city,
      restaurantIsOpen: rest.isOpen,
      dishId: dish.id,
      dishName: dish.name,
      dishVegType: dish.vegType as VegType,
      dishJainFriendly: dish.jainFriendly,
      dishAllergens: dish.allergens,
      quantity: item.quantity,
    });
  }

  const summary = pickTopUsualPair(candidates, {
    city: profile.city,
    diet: profile.diet as Diet,
    allergens: profile.allergens,
    avoidTerms: profile.avoidTerms,
  });

  usualsCache.set(userId, {
    cacheKey,
    summary,
    expiresAt: now + USUALS_TTL_MS,
  });
  return summary;
}
