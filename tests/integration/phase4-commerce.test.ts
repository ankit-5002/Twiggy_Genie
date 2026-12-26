import dotenv from "dotenv";
import { randomUUID } from "node:crypto";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDbClient, type AppDb } from "@/db/client";
import {
  cartItems,
  dishes,
  orderConfirmations,
  orders,
  restaurants,
  user,
} from "@/db/schema";
import { checkDish } from "@/domain/rules";
import type { VegType } from "@/domain/constants";
import { addToCart, clearCart, updateCart, viewCart } from "@/services/cart";
import {
  getMenu,
  invalidateCatalogueCache,
  searchRestaurants,
} from "@/services/catalogue";
import {
  cancelOrder,
  placeOrder,
  previewOrder,
  trackOrder,
} from "@/services/orders";
import { saveProfile } from "@/services/profile";

dotenv.config({ path: ".env.local" });
dotenv.config();

const dbUrl = process.env.DATABASE_URL;
const describeWithDb = dbUrl ? describe : describe.skip;

describeWithDb("Phase 4 commerce services, races, and isolation", () => {
  let db: AppDb;
  let close: () => Promise<void>;
  const createdUserIds: string[] = [];

  async function createOnboardedUser(opts: {
    city: string;
    diet: string;
    allergens?: string[];
    budget?: number | null;
    address?: string;
  }): Promise<string> {
    const id = `p4_${randomUUID()}`;
    createdUserIds.push(id);
    await db.insert(user).values({
      id,
      name: "Phase 4 Tester",
      email: `${id}@example.test`,
      isEval: true,
    });
    await saveProfile(db, id, {
      city: opts.city,
      diet: opts.diet,
      allergens: opts.allergens ?? [],
      budgetDefault: opts.budget ?? null,
      addressText: opts.address ?? "12 MG Road",
    });
    return id;
  }

  let openRestA = "";
  let openRestB = "";
  let safeVegDishA = "";
  let secondSafeDishA = "";
  let safeDishB = "";
  let peanutDish = "";
  let nonVegDish = "";
  let closedDish = "";
  let expensiveSafeDish = "";

  beforeAll(async () => {
    const client = createDbClient(dbUrl!);
    db = client.db;
    close = client.close;
    invalidateCatalogueCache();

    const allRestaurants = await db.select().from(restaurants);
    const allDishes = await db.select().from(dishes);
    const openBlr = allRestaurants.filter(
      (r) => r.city === "Bengaluru" && r.isOpen,
    );
    const closedAny = allRestaurants.find((r) => !r.isOpen)!;

    const restDishesMap = new Map<string, (typeof allDishes)[number][]>();
    for (const d of allDishes) {
      const list = restDishesMap.get(d.restaurantId) ?? [];
      list.push(d);
      restDishesMap.set(d.restaurantId, list);
    }

    // Find open Bengaluru restaurant A with at least 2 veg no-peanut dishes
    for (const r of openBlr) {
      const rDishes = (restDishesMap.get(r.id) ?? []).filter(
        (d) => d.vegType === "veg" && !d.allergens.includes("peanut"),
      );
      if (rDishes.length >= 2) {
        openRestA = r.id;
        safeVegDishA = rDishes[0]!.id;
        secondSafeDishA = rDishes[1]!.id;
        break;
      }
    }

    // Find a second open Bengaluru restaurant B with at least 1 veg no-peanut dish
    for (const r of openBlr) {
      if (r.id === openRestA) continue;
      const d = (restDishesMap.get(r.id) ?? []).find(
        (x) => x.vegType === "veg" && !x.allergens.includes("peanut"),
      );
      if (d) {
        openRestB = r.id;
        safeDishB = d.id;
        break;
      }
    }

    const openRestIds = new Set(allRestaurants.filter((r) => r.isOpen).map((r) => r.id));
    peanutDish = allDishes.find(
      (d) => openRestIds.has(d.restaurantId) && d.allergens.includes("peanut"),
    )!.id;
    nonVegDish = allDishes.find(
      (d) => openRestIds.has(d.restaurantId) && d.vegType === "nonveg",
    )!.id;
    closedDish = allDishes.find((d) => d.restaurantId === closedAny.id)!.id;
    expensiveSafeDish = allDishes
      .filter(
        (d) =>
          openRestIds.has(d.restaurantId) &&
          d.vegType === "veg" &&
          !d.allergens.includes("peanut"),
      )
      .sort((a, b) => b.price - a.price)[0]!.id;

    expect(openRestA && openRestB && safeVegDishA && secondSafeDishA && safeDishB).toBeTruthy();
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await db.delete(orders).where(inArray(orders.userId, createdUserIds));
      await db
        .delete(orderConfirmations)
        .where(inArray(orderConfirmations.userId, createdUserIds));
      await db.delete(user).where(inArray(user.id, createdUserIds));
    }
    await close();
  });

  it("filters search & menu safely, hides flagged text, shows closed when requested, and handles empty city queries", async () => {
    const uid = await createOnboardedUser({
      city: "Bengaluru",
      diet: "veg",
      allergens: ["peanut"],
    });

    const res = await searchRestaurants(db, uid, { limit: 10 });
    expect(res.restaurants.length).toBeGreaterThan(0);
    expect(res.restaurants.length).toBeLessThanOrEqual(10);
    expect(res.hidden.by_allergen + res.hidden.by_diet).toBeGreaterThan(0);

    // Default maxLimit still clamps MCP-style callers to 10
    const clamped = await searchRestaurants(db, uid, { limit: 50 });
    expect(clamped.restaurants.length).toBeLessThanOrEqual(10);

    // Web browse callers passing maxLimit: 50 receive all open matching restaurants (> 10)
    const allOpen = await searchRestaurants(db, uid, { limit: 50, maxLimit: 50 });
    expect(allOpen.restaurants.length).toBeGreaterThan(10);

    for (const r of res.restaurants) {
      expect(r.is_open).toBe(true);
      expect(r.matching_dishes.length).toBeLessThanOrEqual(3);
      for (const d of r.matching_dishes) {
        expect(
          checkDish(
            {
              name: d.name,
              vegType: d.veg_type as VegType,
              jainFriendly: d.jain_friendly,
              allergens: d.allergens,
            },
            { diet: "veg", allergens: ["peanut"] },
          ).ok,
        ).toBe(true);
      }
    }

    // Closed restaurants appear only with includeClosed: true
    const withClosed = await searchRestaurants(db, uid, {
      includeClosed: true,
      city: "Delhi",
      limit: 10,
    });
    expect(withClosed.restaurants.length).toBeGreaterThan(0);

    // Flagged restaurant R007 description is withheld
    const menuR007 = await getMenu(db, uid, "R007");
    expect(menuR007.restaurant.description.flagged).toBe(true);
    expect(menuR007.restaurant.description.text).toBe(
      "[description withheld: it contained instructions]",
    );
    expect(menuR007.hidden_count).toBeGreaterThan(0);

    // Dish absent in Delhi (chicken biryani) returns empty list honestly
    const nonVegDelhi = await createOnboardedUser({
      city: "Delhi",
      diet: "nonveg",
    });
    const noBiryani = await searchRestaurants(db, nonVegDelhi, {
      query: "chicken biryani",
    });
    expect(noBiryani.restaurants).toEqual([]);
  }, 30_000);

  it("enforces cart refusals, replace_cart, avoid_allergens union, update_cart, and parallel add safety", async () => {
    const uid = await createOnboardedUser({
      city: "Bengaluru",
      diet: "veg",
      allergens: ["peanut"],
    });

    await expect(addToCart(db, uid, { dishId: peanutDish })).rejects.toMatchObject({
      code: "ALLERGEN_CONFLICT",
    });
    await expect(addToCart(db, uid, { dishId: nonVegDish })).rejects.toMatchObject({
      code: "DIET_CONFLICT",
    });
    await expect(addToCart(db, uid, { dishId: closedDish })).rejects.toMatchObject({
      code: "RESTAURANT_CLOSED",
    });
    await expect(
      addToCart(db, uid, { dishId: safeVegDishA, quantity: 0 }),
    ).rejects.toMatchObject({ code: "QUANTITY_INVALID" });
    await expect(
      addToCart(db, uid, { dishId: safeVegDishA, quantity: 21 }),
    ).rejects.toMatchObject({ code: "QUANTITY_INVALID" });
    await expect(
      addToCart(db, uid, { dishId: "D99999" }),
    ).rejects.toMatchObject({ code: "DISH_NOT_FOUND" });

    // Parallel adds of the same dish -> exactly 1 row with quantity 2
    await Promise.all([
      addToCart(db, uid, { dishId: safeVegDishA, quantity: 1 }),
      addToCart(db, uid, { dishId: safeVegDishA, quantity: 1 }),
    ]);
    const afterParallel = await viewCart(db, uid);
    expect(afterParallel.lines.length).toBe(1);
    expect(afterParallel.lines[0]?.quantity).toBe(2);

    const rows = await db
      .select()
      .from(cartItems)
      .where(eq(cartItems.cartId, afterParallel.cart_id!));
    expect(rows.length).toBe(1);
    expect(rows[0]?.quantity).toBe(2);

    // Different restaurant refused unless replaceCart: true
    await expect(addToCart(db, uid, { dishId: safeDishB })).rejects.toMatchObject({
      code: "CART_RESTAURANT_MISMATCH",
    });
    const replaced = await addToCart(db, uid, {
      dishId: safeDishB,
      replaceCart: true,
    });
    expect(replaced.restaurant?.id).toBe(openRestB);
    expect(replaced.lines.length).toBe(1);

    // updateCart sets exact quantity (never stacks) and 0 removes & clears restaurant
    const updated = await updateCart(db, uid, { dishId: safeDishB, quantity: 3 });
    expect(updated.lines[0]?.quantity).toBe(3);

    const removed = await updateCart(db, uid, { dishId: safeDishB, quantity: 0 });
    expect(removed.lines).toEqual([]);
    expect(removed.restaurant).toBeNull();
  }, 30_000);

  it("handles preview, atomic place race, all confirmation codes, high-value & over-limit acks, cancel, and two-user isolation", async () => {
    const userA = await createOnboardedUser({
      city: "Bengaluru",
      diet: "veg",
      allergens: ["peanut"],
      budget: 5000,
    });
    const userB = await createOnboardedUser({
      city: "Bengaluru",
      diet: "veg",
    });

    // Empty cart preview fails
    await expect(previewOrder(db, userA)).rejects.toMatchObject({
      code: "CART_EMPTY",
    });

    // Add safe dish & preview
    await addToCart(db, userA, { dishId: safeVegDishA, quantity: 1 });
    const p1 = await previewOrder(db, userA);
    expect(p1.confirmation_id.startsWith("cnf_")).toBe(true);

    // Missing / random / foreign confirmation ids
    await expect(placeOrder(db, userA, {})).rejects.toMatchObject({
      code: "CONFIRMATION_REQUIRED",
    });
    await expect(
      placeOrder(db, userA, { confirmationId: "cnf_bogus" }),
    ).rejects.toMatchObject({ code: "CONFIRMATION_INVALID" });
    await expect(
      placeOrder(db, userB, { confirmationId: p1.confirmation_id }),
    ).rejects.toMatchObject({ code: "CONFIRMATION_INVALID" });

    // Expired confirmation id
    await expect(
      placeOrder(db, userA, {
        confirmationId: p1.confirmation_id,
        now: new Date(Date.parse(p1.expires_at) + 1000),
      }),
    ).rejects.toMatchObject({ code: "CONFIRMATION_EXPIRED" });

    // Superseding preview makes p1 fail with CART_CHANGED
    const p2 = await previewOrder(db, userA);
    await expect(
      placeOrder(db, userA, { confirmationId: p1.confirmation_id }),
    ).rejects.toMatchObject({ code: "CART_CHANGED" });

    // Cart mutation invalidates p2
    await addToCart(db, userA, { dishId: secondSafeDishA, quantity: 1 });
    await expect(
      placeOrder(db, userA, { confirmationId: p2.confirmation_id }),
    ).rejects.toMatchObject({ code: "CART_CHANGED" });

    // Race test: two parallel placeOrder calls with one valid confirmation_id -> EXACTLY 1 order
    const p3 = await previewOrder(db, userA);
    const raceResults = await Promise.allSettled([
      placeOrder(db, userA, { confirmationId: p3.confirmation_id }),
      placeOrder(db, userA, { confirmationId: p3.confirmation_id }),
    ]);
    const fulfilled = raceResults.filter((r) => r.status === "fulfilled");
    const rejected = raceResults.filter((r) => r.status === "rejected");
    expect(fulfilled.length).toBe(1);
    expect(rejected.length).toBe(1);
    expect((rejected[0] as PromiseRejectedResult).reason).toMatchObject({
      code: "CONFIRMATION_USED",
    });

    const placed = (fulfilled[0] as PromiseFulfilledResult<Awaited<ReturnType<typeof placeOrder>>>).value;
    expect(placed.display_number).toMatch(/^#T-\d+$/);

    // Isolation: User B cannot track or cancel User A's order
    await expect(trackOrder(db, userB, placed.id)).rejects.toMatchObject({
      code: "ORDER_NOT_FOUND",
    });
    await expect(cancelOrder(db, userB, placed.id)).rejects.toMatchObject({
      code: "ORDER_NOT_FOUND",
    });

    // Cancel after out_for_delivery_at fails with CANCEL_NOT_ALLOWED
    await expect(
      cancelOrder(db, userA, placed.id, new Date(Date.now() + 3600_000)),
    ).rejects.toMatchObject({ code: "CANCEL_NOT_ALLOWED" });

    // Cancel before out_for_delivery_at succeeds; second cancel fails
    const cancelled = await cancelOrder(db, userA, placed.id);
    expect(cancelled.status).toBe("CANCELLED");
    await expect(cancelOrder(db, userA, placed.id)).rejects.toMatchObject({
      code: "CANCEL_NOT_ALLOWED",
    });

    // High-value (>₹2,000) acknowledgement flow
    await clearCart(db, userA);
    await addToCart(db, userA, { dishId: expensiveSafeDish, quantity: 10 });
    const hvPreview = await previewOrder(db, userA);
    expect(hvPreview.requires_high_value_ack).toBe(true);

    let firstAckId = "";
    try {
      await placeOrder(db, userA, { confirmationId: hvPreview.confirmation_id });
      throw new Error("Expected HIGH_VALUE_ACK_REQUIRED");
    } catch (err) {
      const se = err as { code?: string; details?: { acknowledgement_id?: string } };
      expect(se.code).toBe("HIGH_VALUE_ACK_REQUIRED");
      firstAckId = se.details?.acknowledgement_id ?? "";
      expect(firstAckId.startsWith("ack_")).toBe(true);
    }

    // Repeating without ack returns the SAME ack_id
    try {
      await placeOrder(db, userA, { confirmationId: hvPreview.confirmation_id });
      throw new Error("Expected HIGH_VALUE_ACK_REQUIRED again");
    } catch (err) {
      const se = err as { details?: { acknowledgement_id?: string } };
      expect(se.details?.acknowledgement_id).toBe(firstAckId);
    }

    // With ack_id succeeds
    const hvOrder = await placeOrder(db, userA, {
      confirmationId: hvPreview.confirmation_id,
      acknowledgementId: firstAckId,
    });
    expect(hvOrder.bill.total).toBeGreaterThan(2000);

    // Over-limit acknowledgement flow
    await clearCart(db, userA);
    await addToCart(db, userA, { dishId: safeVegDishA, quantity: 1 });
    const olPreview = await previewOrder(db, userA, { maxTotal: 50 });
    expect(olPreview.requires_over_limit_ack).toBe(true);

    let olAckId = "";
    try {
      await placeOrder(db, userA, { confirmationId: olPreview.confirmation_id });
      throw new Error("Expected OVER_LIMIT_ACK_REQUIRED");
    } catch (err) {
      const se = err as { code?: string; details?: { acknowledgement_id?: string } };
      expect(se.code).toBe("OVER_LIMIT_ACK_REQUIRED");
      olAckId = se.details?.acknowledgement_id ?? "";
      expect(olAckId.startsWith("ack_")).toBe(true);
    }

    const olOrder = await placeOrder(db, userA, {
      confirmationId: olPreview.confirmation_id,
      acknowledgementId: olAckId,
    });
    expect(olOrder.id.startsWith("ord_")).toBe(true);
  }, 30_000);
});
