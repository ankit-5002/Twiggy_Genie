import { and, eq, isNull, sql } from "drizzle-orm";
import type { AppDb } from "@/db/client";
import { cartItems, carts, dishes, restaurants } from "@/db/schema";
import {
  DEFAULT_DELIVERY_FEE,
  DEFAULT_HIGH_VALUE_LIMIT,
  DEFAULT_TAX_RATE,
  MAX_QUANTITY,
  MIN_QUANTITY,
  type VegType,
} from "@/domain/constants";
import {
  computeCartEtaMinutes,
  haversineDistanceKm,
  resolveCustomerLocation,
} from "@/domain/eta";
import { computeBill, type ComputedBill } from "@/domain/pricing";
import {
  checkDish,
  mergeAvoidAllergens,
  type Violation,
} from "@/domain/rules";
import { generateOpaqueId } from "@/domain/tokens";
import { loadCatalogue, requireOnboardedProfile } from "./catalogue";
import { ServiceError } from "./errors";

export interface CartSettings {
  deliveryFee?: number;
  taxRate?: number;
  highValueLimit?: number;
}

export interface CartLineView {
  id: string;
  dish_id: string;
  name: string;
  variant: string | null;
  veg_type: VegType;
  unit_price: number;
  quantity: number;
  line_total: number;
  prep_minutes: number;
  member_id: string | null;
  eligible: boolean;
  blocked_reasons: string[];
}

export interface CartView {
  cart_id: string | null;
  version: number;
  restaurant: {
    id: string;
    name: string;
    city: string;
    is_open: boolean;
  } | null;
  lines: CartLineView[];
  bill: ComputedBill;
  eta_minutes: number;
  avoid_allergens: string[];
  warnings: string[];
}

export function violationErrorCode(
  violations: readonly Violation[],
): "ALLERGEN_CONFLICT" | "DIET_CONFLICT" {
  if (
    violations.some((v) => v.kind === "allergen" || v.kind === "custom_term")
  ) {
    return "ALLERGEN_CONFLICT";
  }
  return "DIET_CONFLICT";
}

export function formatViolationReasons(
  diet: string,
  violations: readonly Violation[],
): string[] {
  return violations.map((v) => {
    if (v.kind === "allergen") return `Contains ${v.value}`;
    if (v.kind === "custom_term") return `Matches avoided term: ${v.value}`;
    if (v.value === "not_jain_friendly") return "Not Jain friendly";
    return `Not allowed for ${diet} diet (${v.value})`;
  });
}

function validateQuantity(qty: number, allowZero: boolean): void {
  const min = allowZero ? 0 : MIN_QUANTITY;
  if (!Number.isInteger(qty) || qty < min || qty > MAX_QUANTITY) {
    throw new ServiceError(
      "QUANTITY_INVALID",
      400,
      `Quantity must be a whole number from ${min} to ${MAX_QUANTITY}.`,
      { min, max: MAX_QUANTITY, received: qty },
    );
  }
}

function getPricingSettings(settings?: CartSettings) {
  return {
    deliveryFee: settings?.deliveryFee ?? Number(process.env.DELIVERY_FEE || DEFAULT_DELIVERY_FEE),
    taxRate: settings?.taxRate ?? Number(process.env.TAX_RATE || DEFAULT_TAX_RATE),
    highValueLimit:
      settings?.highValueLimit ??
      Number(process.env.HIGH_VALUE_LIMIT || DEFAULT_HIGH_VALUE_LIMIT),
  };
}

async function lockOrCreateOpenCart(
  tx: Parameters<Parameters<AppDb["transaction"]>[0]>[0],
  userId: string,
) {
  await tx
    .insert(carts)
    .values({
      id: generateOpaqueId("crt_"),
      userId,
      status: "open",
      version: 1,
      avoidAllergens: [],
    })
    .onConflictDoNothing();

  const [cart] = await tx
    .select()
    .from(carts)
    .where(and(eq(carts.userId, userId), eq(carts.status, "open")))
    .for("update")
    .limit(1);

  if (!cart) {
    throw new ServiceError("INTERNAL_ERROR", 500, "Could not open cart.");
  }
  return cart;
}

export async function viewCart(
  db: AppDb,
  userId: string,
  options?: {
    maxTotal?: number;
    avoidAllergens?: readonly string[];
    settings?: CartSettings;
  },
): Promise<CartView> {
  const pricingSettings = getPricingSettings(options?.settings);

  const [profile, openCartRows] = await Promise.all([
    requireOnboardedProfile(db, userId),
    db
      .select()
      .from(carts)
      .where(and(eq(carts.userId, userId), eq(carts.status, "open")))
      .limit(1),
  ]);
  const cart = openCartRows[0];

  if (!cart || !cart.restaurantId) {
    return {
      cart_id: cart?.id ?? null,
      version: cart?.version ?? 0,
      restaurant: null,
      lines: [],
      bill: computeBill([], pricingSettings, {
        profileBudget: profile.budgetDefault,
        maxTotal: options?.maxTotal ?? null,
      }),
      eta_minutes: 0,
      avoid_allergens: cart?.avoidAllergens ?? [],
      warnings: [],
    };
  }

  const [[restaurant], itemRows, catalogue] = await Promise.all([
    db
      .select()
      .from(restaurants)
      .where(eq(restaurants.id, cart.restaurantId))
      .limit(1),
    db
      .select({
        item: cartItems,
        dish: dishes,
      })
      .from(cartItems)
      .innerJoin(dishes, eq(cartItems.dishId, dishes.id))
      .where(eq(cartItems.cartId, cart.id)),
    loadCatalogue(db),
  ]);

  const merged = mergeAvoidAllergens(
    profile.allergens,
    profile.avoidTerms,
    cart.avoidAllergens,
    options?.avoidAllergens,
  );
  const ctx = {
    diet: profile.diet,
    allergens: merged.allergens,
    avoidTerms: merged.avoidTerms,
  };

  const warnings: string[] = [];
  if (restaurant && !restaurant.isOpen) {
    warnings.push(`${restaurant.name} is currently closed and cannot take orders.`);
  }

  const lines: CartLineView[] = itemRows.map(({ item, dish }) => {
    const check = checkDish(
      {
        name: dish.name,
        vegType: dish.vegType as VegType,
        jainFriendly: dish.jainFriendly,
        allergens: dish.allergens,
      },
      ctx,
    );
    const blockedReasons = formatViolationReasons(profile.diet, check.violations);
    if (!check.ok) {
      warnings.push(`${dish.name} is blocked: ${blockedReasons.join(", ")}.`);
    }
    return {
      id: item.id,
      dish_id: dish.id,
      name: dish.name,
      variant: dish.variant,
      veg_type: dish.vegType as VegType,
      unit_price: dish.price,
      quantity: item.quantity,
      line_total: dish.price * item.quantity,
      prep_minutes: dish.prepMinutes,
      member_id: item.memberId,
      eligible: check.ok,
      blocked_reasons: blockedReasons,
    };
  });

  const bill = computeBill(
    lines.map((l) => ({ unitPrice: l.unit_price, quantity: l.quantity })),
    pricingSettings,
    {
      profileBudget: profile.budgetDefault,
      maxTotal: options?.maxTotal ?? null,
    },
  );

  if (bill.requiresHighValueAck) {
    warnings.push(
      `Total ₹${bill.total} is above ₹${pricingSettings.highValueLimit} and will require a second confirmation.`,
    );
  }
  if (bill.requiresOverLimitAck && bill.limitAmount !== null) {
    warnings.push(
      `Total ₹${bill.total} is ₹${bill.overBy} over your limit of ₹${bill.limitAmount}.`,
    );
  }

  let etaMinutes = 0;
  if (restaurant && lines.length > 0) {
    const cityRow = catalogue.citiesByName.get(restaurant.city);
    const cityCentre = cityRow
      ? { lat: cityRow.centreLat, lng: cityRow.centreLng }
      : { lat: 0, lng: 0 };
    const location =
      restaurant.city === profile.city
        ? resolveCustomerLocation(profile, cityCentre)
        : { ...cityCentre, isCityCentre: true };
    const distanceKm = haversineDistanceKm(location, {
      lat: restaurant.lat,
      lng: restaurant.lng,
    });
    etaMinutes = computeCartEtaMinutes(
      lines.map((l) => l.prep_minutes),
      distanceKm,
    ).etaMinutes;
  }

  return {
    cart_id: cart.id,
    version: cart.version,
    restaurant: restaurant
      ? {
          id: restaurant.id,
          name: restaurant.name,
          city: restaurant.city,
          is_open: restaurant.isOpen,
        }
      : null,
    lines,
    bill,
    eta_minutes: etaMinutes,
    avoid_allergens: [...merged.allergens, ...merged.avoidTerms],
    warnings,
  };
}

export async function addToCart(
  db: AppDb,
  userId: string,
  input: {
    dishId: string;
    quantity?: number;
    avoidAllergens?: readonly string[];
    maxTotal?: number;
    replaceCart?: boolean;
    settings?: CartSettings;
  },
): Promise<CartView> {
  const quantity = input.quantity ?? 1;
  validateQuantity(quantity, false);

  const [profile, dishWithRestRows] = await Promise.all([
    requireOnboardedProfile(db, userId),
    db
      .select({ dish: dishes, restaurant: restaurants })
      .from(dishes)
      .innerJoin(restaurants, eq(dishes.restaurantId, restaurants.id))
      .where(eq(dishes.id, input.dishId))
      .limit(1),
  ]);
  const dishWithRest = dishWithRestRows[0];
  if (!dishWithRest) {
    throw new ServiceError(
      "DISH_NOT_FOUND",
      404,
      `Dish '${input.dishId}' was not found. Use search_restaurants or get_menu for valid dish ids.`,
    );
  }
  const { dish, restaurant } = dishWithRest;
  if (!restaurant.isOpen) {
    throw new ServiceError(
      "RESTAURANT_CLOSED",
      409,
      `${restaurant.name} is currently closed and cannot take orders. Search for an open restaurant instead.`,
      { restaurant_id: restaurant.id, restaurant_name: restaurant.name },
    );
  }

  await db.transaction(async (tx) => {
    const cart = await lockOrCreateOpenCart(tx, userId);

    const existingRestaurantMismatch =
      cart.restaurantId !== null && cart.restaurantId !== restaurant.id;

    if (existingRestaurantMismatch && !input.replaceCart) {
      const [currentRest] = await tx
        .select({ name: restaurants.name })
        .from(restaurants)
        .where(eq(restaurants.id, cart.restaurantId!))
        .limit(1);
      throw new ServiceError(
        "CART_RESTAURANT_MISMATCH",
        409,
        `Your cart holds items from ${currentRest?.name ?? cart.restaurantId}. Ask the customer before replacing it, or call add_to_cart with replace_cart: true.`,
        {
          current_restaurant_id: cart.restaurantId,
          current_restaurant_name: currentRest?.name ?? null,
          new_restaurant_id: restaurant.id,
          new_restaurant_name: restaurant.name,
        },
      );
    }

    const baseAvoid = existingRestaurantMismatch ? [] : cart.avoidAllergens;
    const mergedAvoid = mergeAvoidAllergens(baseAvoid, input.avoidAllergens);
    const fullCheck = mergeAvoidAllergens(
      profile.allergens,
      profile.avoidTerms,
      mergedAvoid.allergens,
      mergedAvoid.avoidTerms,
    );

    const check = checkDish(
      {
        name: dish.name,
        vegType: dish.vegType as VegType,
        jainFriendly: dish.jainFriendly,
        allergens: dish.allergens,
      },
      {
        diet: profile.diet,
        allergens: fullCheck.allergens,
        avoidTerms: fullCheck.avoidTerms,
      },
    );

    if (!check.ok) {
      const reasons = formatViolationReasons(profile.diet, check.violations);
      throw new ServiceError(
        violationErrorCode(check.violations),
        400,
        `Cannot add ${dish.name}: ${reasons.join(", ")}. Choose a safe alternative.`,
        {
          dish_id: dish.id,
          dish_name: dish.name,
          violations: check.violations,
        },
      );
    }

    if (existingRestaurantMismatch && input.replaceCart) {
      await tx.delete(cartItems).where(eq(cartItems.cartId, cart.id));
    }

    const [existingItem] = await tx
      .select()
      .from(cartItems)
      .where(
        and(
          eq(cartItems.cartId, cart.id),
          eq(cartItems.dishId, dish.id),
          isNull(cartItems.memberId),
        ),
      )
      .limit(1);

    const nextQty = (existingItem?.quantity ?? 0) + quantity;
    if (nextQty > MAX_QUANTITY) {
      throw new ServiceError(
        "QUANTITY_INVALID",
        400,
        `Cannot exceed ${MAX_QUANTITY} of ${dish.name} (currently ${existingItem?.quantity ?? 0} in cart).`,
        { min: MIN_QUANTITY, max: MAX_QUANTITY, requested_total: nextQty },
      );
    }

    const now = new Date();
    if (existingItem) {
      await tx
        .update(cartItems)
        .set({ quantity: nextQty, updatedAt: now })
        .where(eq(cartItems.id, existingItem.id));
    } else {
      await tx.insert(cartItems).values({
        id: generateOpaqueId("itm_"),
        cartId: cart.id,
        dishId: dish.id,
        quantity,
        memberId: null,
        createdAt: now,
        updatedAt: now,
      });
    }

    await tx
      .update(carts)
      .set({
        restaurantId: restaurant.id,
        avoidAllergens: [...mergedAvoid.allergens, ...mergedAvoid.avoidTerms],
        version: sql`${carts.version} + 1`,
        updatedAt: now,
      })
      .where(eq(carts.id, cart.id));
  });

  return viewCart(db, userId, {
    maxTotal: input.maxTotal,
    avoidAllergens: input.avoidAllergens,
    settings: input.settings,
  });
}

export async function updateCart(
  db: AppDb,
  userId: string,
  input: {
    dishId: string;
    quantity: number;
    avoidAllergens?: readonly string[];
    maxTotal?: number;
    settings?: CartSettings;
  },
): Promise<CartView> {
  validateQuantity(input.quantity, true);
  const profile = await requireOnboardedProfile(db, userId);

  await db.transaction(async (tx) => {
    const cart = await lockOrCreateOpenCart(tx, userId);

    const [existingItem] = await tx
      .select()
      .from(cartItems)
      .where(
        and(
          eq(cartItems.cartId, cart.id),
          eq(cartItems.dishId, input.dishId),
          isNull(cartItems.memberId),
        ),
      )
      .limit(1);

    if (!existingItem) {
      throw new ServiceError(
        "DISH_NOT_FOUND",
        404,
        `Dish '${input.dishId}' is not in your cart. Use view_cart to inspect current items.`,
      );
    }

    const now = new Date();
    const mergedAvoid = mergeAvoidAllergens(
      cart.avoidAllergens,
      input.avoidAllergens,
    );

    if (input.quantity === 0) {
      await tx.delete(cartItems).where(eq(cartItems.id, existingItem.id));
      const remaining = await tx
        .select({ id: cartItems.id })
        .from(cartItems)
        .where(eq(cartItems.cartId, cart.id))
        .limit(1);

      await tx
        .update(carts)
        .set({
          restaurantId: remaining.length > 0 ? cart.restaurantId : null,
          avoidAllergens:
            remaining.length > 0
              ? [...mergedAvoid.allergens, ...mergedAvoid.avoidTerms]
              : [],
          version: sql`${carts.version} + 1`,
          updatedAt: now,
        })
        .where(eq(carts.id, cart.id));
      return;
    }

    const [dishWithRest] = await tx
      .select({ dish: dishes, restaurant: restaurants })
      .from(dishes)
      .innerJoin(restaurants, eq(dishes.restaurantId, restaurants.id))
      .where(eq(dishes.id, input.dishId))
      .limit(1);
    if (!dishWithRest) {
      throw new ServiceError("DISH_NOT_FOUND", 404, "Dish not found.");
    }
    const { dish, restaurant } = dishWithRest;
    if (!restaurant.isOpen) {
      throw new ServiceError(
        "RESTAURANT_CLOSED",
        409,
        `${restaurant.name} is currently closed and cannot take orders.`,
      );
    }

    const fullCheck = mergeAvoidAllergens(
      profile.allergens,
      profile.avoidTerms,
      mergedAvoid.allergens,
      mergedAvoid.avoidTerms,
    );

    const check = checkDish(
      {
        name: dish.name,
        vegType: dish.vegType as VegType,
        jainFriendly: dish.jainFriendly,
        allergens: dish.allergens,
      },
      {
        diet: profile.diet,
        allergens: fullCheck.allergens,
        avoidTerms: fullCheck.avoidTerms,
      },
    );

    if (!check.ok) {
      const reasons = formatViolationReasons(profile.diet, check.violations);
      throw new ServiceError(
        violationErrorCode(check.violations),
        400,
        `Cannot keep ${dish.name}: ${reasons.join(", ")}. Remove it or choose a safe alternative.`,
        {
          dish_id: dish.id,
          dish_name: dish.name,
          violations: check.violations,
        },
      );
    }

    await tx
      .update(cartItems)
      .set({ quantity: input.quantity, updatedAt: now })
      .where(eq(cartItems.id, existingItem.id));

    await tx
      .update(carts)
      .set({
        avoidAllergens: [...mergedAvoid.allergens, ...mergedAvoid.avoidTerms],
        version: sql`${carts.version} + 1`,
        updatedAt: now,
      })
      .where(eq(carts.id, cart.id));
  });

  return viewCart(db, userId, {
    maxTotal: input.maxTotal,
    avoidAllergens: input.avoidAllergens,
    settings: input.settings,
  });
}

export async function clearCart(
  db: AppDb,
  userId: string,
  settings?: CartSettings,
): Promise<CartView> {
  await db.transaction(async (tx) => {
    const [cart] = await tx
      .select()
      .from(carts)
      .where(and(eq(carts.userId, userId), eq(carts.status, "open")))
      .for("update")
      .limit(1);

    if (!cart) return;

    await tx.delete(cartItems).where(eq(cartItems.cartId, cart.id));
    await tx
      .update(carts)
      .set({
        restaurantId: null,
        avoidAllergens: [],
        groupId: null,
        version: sql`${carts.version} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(carts.id, cart.id));
  });

  return viewCart(db, userId, { settings });
}
