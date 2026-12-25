import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { AppDb } from "@/db/client";
import {
  cartItems,
  carts,
  cities,
  dishes,
  groupMembers,
  groupOrders,
  orderConfirmations,
  orderEvents,
  orderItems,
  orders,
  restaurants,
} from "@/db/schema";
import {
  computeCartHash,
  computeConfirmationExpiry,
  generateAcknowledgementId,
  generateConfirmationId,
} from "@/domain/confirmation";
import {
  DEFAULT_CONFIRMATION_TTL_MIN,
  DEFAULT_DELIVERY_FEE,
  DEFAULT_HANDOVER_MIN,
  DEFAULT_HIGH_VALUE_LIMIT,
  DEFAULT_SIM_SPEED,
  DEFAULT_TAX_RATE,
  DEFAULT_TRAVEL_SPEED_KMH,
  type OrderStatus,
  type VegType,
} from "@/domain/constants";
import {
  computeCartEtaMinutes,
  haversineDistanceKm,
  resolveCustomerLocation,
} from "@/domain/eta";
import {
  buildOrderTimeline,
  canCancelOrder,
  computeMinutesRemaining,
  getReachedOrderEvents,
  orderStatus,
} from "@/domain/lifecycle";
import { computeBill, type ComputedBill } from "@/domain/pricing";
import { checkDish, mergeAvoidAllergens } from "@/domain/rules";
import { generateOpaqueId } from "@/domain/tokens";
import {
  formatViolationReasons,
  violationErrorCode,
  type CartSettings,
} from "./cart";
import { requireOnboardedProfile } from "./catalogue";
import { ServiceError } from "./errors";

export interface OrderSettings extends CartSettings {
  travelSpeedKmh?: number;
  handoverMin?: number;
  confirmationTtlMin?: number;
  simSpeed?: number;
}

function resolveOrderSettings(settings?: OrderSettings) {
  return {
    deliveryFee:
      settings?.deliveryFee ??
      Number(process.env.DELIVERY_FEE || DEFAULT_DELIVERY_FEE),
    taxRate:
      settings?.taxRate ?? Number(process.env.TAX_RATE || DEFAULT_TAX_RATE),
    highValueLimit:
      settings?.highValueLimit ??
      Number(process.env.HIGH_VALUE_LIMIT || DEFAULT_HIGH_VALUE_LIMIT),
    travelSpeedKmh:
      settings?.travelSpeedKmh ??
      Number(process.env.TRAVEL_SPEED_KMH || DEFAULT_TRAVEL_SPEED_KMH),
    handoverMin:
      settings?.handoverMin ??
      Number(process.env.HANDOVER_MIN || DEFAULT_HANDOVER_MIN),
    confirmationTtlMin:
      settings?.confirmationTtlMin ??
      Number(process.env.CONFIRMATION_TTL_MIN || DEFAULT_CONFIRMATION_TTL_MIN),
    simSpeed:
      settings?.simSpeed ?? Number(process.env.SIM_SPEED || DEFAULT_SIM_SPEED),
  };
}

interface BillSnapshot {
  restaurant_id: string;
  restaurant_name: string;
  prep_minutes: number;
  travel_minutes: number;
  eta_minutes: number;
  address_text: string | null;
  lat: number | null;
  lng: number | null;
  lines: {
    dish_id: string;
    dish_name: string;
    unit_price: number;
    quantity: number;
    member_id: string | null;
    member_name: string | null;
  }[];
}

export interface PreviewOrderOutput {
  confirmation_id: string;
  expires_at: string;
  bill: ComputedBill;
  lines: BillSnapshot["lines"];
  restaurant: {
    id: string;
    name: string;
  };
  eta_minutes: number;
  delivery_address: string;
  warnings: string[];
  requires_high_value_ack: boolean;
  requires_over_limit_ack: boolean;
}

export interface OrderSummaryOutput {
  id: string;
  number: number;
  display_number: string;
  restaurant_id: string;
  restaurant_name: string;
  status: OrderStatus;
  can_cancel: boolean;
  eta_minutes: number;
  minutes_remaining: number;
  bill: {
    subtotal: number;
    delivery_charge: number;
    tax: number;
    total: number;
  };
  address_text: string | null;
  items: {
    dish_id: string;
    dish_name: string;
    unit_price: number;
    quantity: number;
    member_name: string | null;
  }[];
  history: { id?: number; status: OrderStatus; at: string }[];
  placed_at: string;
  cancelled_at: string | null;
}

export async function previewOrder(
  db: AppDb,
  userId: string,
  input?: {
    maxTotal?: number;
    avoidAllergens?: readonly string[];
    settings?: OrderSettings;
    now?: Date;
  },
): Promise<PreviewOrderOutput> {
  const profile = await requireOnboardedProfile(db, userId);
  const cfg = resolveOrderSettings(input?.settings);
  const now = input?.now ?? new Date();

  return db.transaction(async (tx) => {
    const [cart] = await tx
      .select()
      .from(carts)
      .where(and(eq(carts.userId, userId), eq(carts.status, "open")))
      .for("update")
      .limit(1);

    if (!cart || !cart.restaurantId) {
      throw new ServiceError(
        "CART_EMPTY",
        400,
        "Your cart is empty. Add a dish before previewing the order.",
      );
    }

    const [restaurant] = await tx
      .select()
      .from(restaurants)
      .where(eq(restaurants.id, cart.restaurantId))
      .limit(1);

    if (!restaurant || !restaurant.isOpen) {
      throw new ServiceError(
        "RESTAURANT_CLOSED",
        409,
        `${restaurant?.name ?? "This restaurant"} is currently closed and cannot take orders.`,
      );
    }

    const rows = await tx
      .select({ item: cartItems, dish: dishes })
      .from(cartItems)
      .innerJoin(dishes, eq(cartItems.dishId, dishes.id))
      .where(eq(cartItems.cartId, cart.id));

    if (rows.length === 0) {
      throw new ServiceError(
        "CART_EMPTY",
        400,
        "Your cart is empty. Add a dish before previewing the order.",
      );
    }

    const mergedAvoid = mergeAvoidAllergens(
      profile.allergens,
      profile.avoidTerms,
      cart.avoidAllergens,
      input?.avoidAllergens,
    );

    const ctx = {
      diet: profile.diet,
      allergens: mergedAvoid.allergens,
      avoidTerms: mergedAvoid.avoidTerms,
    };

    const memberIds = Array.from(
      new Set(
        rows
          .map(({ item }) => item.memberId)
          .filter((id): id is string => Boolean(id)),
      ),
    );
    const memberMap = new Map<
      string,
      { displayName: string; diet: "veg" | "jain" | "eggetarian" | "nonveg"; allergens: string[] }
    >();
    if (memberIds.length > 0) {
      const mRows = await tx
        .select()
        .from(groupMembers)
        .where(inArray(groupMembers.id, memberIds));
      for (const m of mRows) {
        memberMap.set(m.id, {
          displayName: m.displayName,
          diet: m.diet,
          allergens: m.allergens,
        });
      }
    }

    for (const { item, dish } of rows) {
      const member = item.memberId ? memberMap.get(item.memberId) : undefined;
      const lineCtx = member
        ? { diet: member.diet, allergens: member.allergens, avoidTerms: [] as string[] }
        : ctx;
      const check = checkDish(
        {
          name: dish.name,
          vegType: dish.vegType as VegType,
          jainFriendly: dish.jainFriendly,
          allergens: dish.allergens,
        },
        lineCtx,
      );
      if (!check.ok) {
        const reasons = formatViolationReasons(lineCtx.diet, check.violations);
        const who = member ? `${member.displayName}'s choice ` : "";
        throw new ServiceError(
          violationErrorCode(check.violations),
          400,
          `${who}${dish.name} is blocked: ${reasons.join(", ")}. Remove it before ordering.`,
          { dish_id: dish.id, dish_name: dish.name, violations: check.violations },
        );
      }
    }

    const [cityRow] = await tx
      .select()
      .from(cities)
      .where(eq(cities.name, restaurant.city))
      .limit(1);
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
    const eta = computeCartEtaMinutes(
      rows.map(({ dish }) => dish.prepMinutes),
      distanceKm,
      {
        travelSpeedKmh: cfg.travelSpeedKmh,
        handoverMin: cfg.handoverMin,
      },
    );

    const bill = computeBill(
      rows.map(({ item, dish }) => ({
        unitPrice: dish.price,
        quantity: item.quantity,
      })),
      cfg,
      {
        profileBudget: profile.budgetDefault,
        maxTotal: input?.maxTotal ?? null,
      },
    );

    const addressText = profile.addressText ?? `City centre, ${profile.city}`;
    const snapshotLines: BillSnapshot["lines"] = rows.map(({ item, dish }) => ({
      dish_id: dish.id,
      dish_name: dish.name,
      unit_price: dish.price,
      quantity: item.quantity,
      member_id: item.memberId,
      member_name: item.memberId ? (memberMap.get(item.memberId)?.displayName ?? null) : null,
    }));

    const cartHash = computeCartHash({
      restaurantId: restaurant.id,
      lines: snapshotLines.map((l) => ({
        dishId: l.dish_id,
        quantity: l.quantity,
        unitPrice: l.unit_price,
        memberId: l.member_id,
      })),
      subtotal: bill.subtotal,
      deliveryCharge: bill.deliveryCharge,
      tax: bill.tax,
      total: bill.total,
      addressText,
    });

    const billSnapshot: BillSnapshot = {
      restaurant_id: restaurant.id,
      restaurant_name: restaurant.name,
      prep_minutes: Math.max(1, eta.prepMinutes),
      travel_minutes: eta.travelMinutes,
      eta_minutes: Math.max(1, eta.etaMinutes),
      address_text: addressText,
      lat: location.lat,
      lng: location.lng,
      lines: snapshotLines,
    };

    // Persist any newly supplied avoid_allergens on the cart so place_order re-checks them
    if (input?.avoidAllergens && input.avoidAllergens.length > 0) {
      const cartOnlyAvoid = mergeAvoidAllergens(
        cart.avoidAllergens,
        input.avoidAllergens,
      );
      await tx
        .update(carts)
        .set({
          avoidAllergens: [
            ...cartOnlyAvoid.allergens,
            ...cartOnlyAvoid.avoidTerms,
          ],
          updatedAt: now,
        })
        .where(eq(carts.id, cart.id));
    }

    // Supersede older unused confirmations for this cart in one statement
    await tx.execute(sql`
      UPDATE order_confirmations
      SET superseded_at = ${now}
      WHERE cart_id = ${cart.id}
        AND consumed_at IS NULL
        AND superseded_at IS NULL
    `);

    const confirmationId = generateConfirmationId();
    const expiresAt = computeConfirmationExpiry(now, cfg.confirmationTtlMin);

    await tx.insert(orderConfirmations).values({
      id: confirmationId,
      userId,
      cartId: cart.id,
      cartVersion: cart.version,
      cartHash,
      subtotal: bill.subtotal,
      deliveryCharge: bill.deliveryCharge,
      tax: bill.tax,
      total: bill.total,
      bill: billSnapshot,
      limitAmount: bill.limitAmount,
      requiresHighValueAck: bill.requiresHighValueAck,
      requiresOverLimitAck: bill.requiresOverLimitAck,
      issuedAt: now,
      expiresAt,
      createdAt: now,
    });

    const warnings: string[] = [];
    if (bill.requiresHighValueAck) {
      warnings.push(
        `High-value order: total ₹${bill.total} exceeds ₹${cfg.highValueLimit}. A second confirmation will be required before placing.`,
      );
    }
    if (bill.requiresOverLimitAck && bill.limitAmount !== null) {
      warnings.push(
        `Over limit: total ₹${bill.total} exceeds your limit of ₹${bill.limitAmount} by ₹${bill.overBy}. A second confirmation will be required.`,
      );
    }

    return {
      confirmation_id: confirmationId,
      expires_at: expiresAt.toISOString(),
      bill,
      lines: snapshotLines,
      restaurant: {
        id: restaurant.id,
        name: restaurant.name,
      },
      eta_minutes: billSnapshot.eta_minutes,
      delivery_address: addressText,
      warnings,
      requires_high_value_ack: bill.requiresHighValueAck,
      requires_over_limit_ack: bill.requiresOverLimitAck,
    };
  });
}

async function syncOrderEvents(
  db: AppDb,
  order: typeof orders.$inferSelect,
  now: Date,
): Promise<{ id: number; status: OrderStatus; at: Date }[]> {
  const reached = getReachedOrderEvents(
    {
      placedAt: order.placedAt,
      acceptedAt: order.acceptedAt,
      preparingAt: order.preparingAt,
      outForDeliveryAt: order.outForDeliveryAt,
      deliveredAt: order.deliveredAt,
      cancelledAt: order.cancelledAt,
      etaMinutes: order.etaMinutes,
    },
    now,
  );

  let stored = await db
    .select()
    .from(orderEvents)
    .where(eq(orderEvents.orderId, order.id));

  const existingStatuses = new Set(stored.map((e) => e.status));
  const missing = reached.filter((ev) => !existingStatuses.has(ev.status));

  if (missing.length > 0) {
    await db
      .insert(orderEvents)
      .values(
        missing.map((ev) => ({
          orderId: order.id,
          status: ev.status,
          at: ev.at,
        })),
      )
      .onConflictDoNothing({
        target: [orderEvents.orderId, orderEvents.status],
      });

    stored = await db
      .select()
      .from(orderEvents)
      .where(eq(orderEvents.orderId, order.id));
  }

  stored.sort((a, b) => a.at.getTime() - b.at.getTime() || a.id - b.id);
  return stored.map((e) => ({
    id: e.id,
    status: e.status as OrderStatus,
    at: e.at,
  }));
}

function buildOrderSummary(
  order: typeof orders.$inferSelect,
  restaurantName: string,
  items: (typeof orderItems.$inferSelect)[],
  events: { id?: number; status: OrderStatus; at: Date }[],
  now: Date,
): OrderSummaryOutput {
  const lifecycle = {
    placedAt: order.placedAt,
    acceptedAt: order.acceptedAt,
    preparingAt: order.preparingAt,
    outForDeliveryAt: order.outForDeliveryAt,
    deliveredAt: order.deliveredAt,
    cancelledAt: order.cancelledAt,
    etaMinutes: order.etaMinutes,
  };
  return {
    id: order.id,
    number: order.number,
    display_number: `#T-${order.number}`,
    restaurant_id: order.restaurantId,
    restaurant_name: restaurantName,
    status: orderStatus(lifecycle, now),
    can_cancel: canCancelOrder(lifecycle, now),
    eta_minutes: order.etaMinutes,
    minutes_remaining: computeMinutesRemaining(lifecycle, now),
    bill: {
      subtotal: order.subtotal,
      delivery_charge: order.deliveryCharge,
      tax: order.tax,
      total: order.total,
    },
    address_text: order.addressText,
    items: items.map((i) => ({
      dish_id: i.dishId,
      dish_name: i.dishName,
      unit_price: i.unitPrice,
      quantity: i.quantity,
      member_name: i.memberName,
    })),
    history: events.map((e) => ({
      ...(e.id !== undefined ? { id: e.id } : {}),
      status: e.status,
      at: e.at.toISOString(),
    })),
    placed_at: order.placedAt.toISOString(),
    cancelled_at: order.cancelledAt?.toISOString() ?? null,
  };
}

export async function placeOrder(
  db: AppDb,
  userId: string,
  input: {
    confirmationId?: string;
    acknowledgementId?: string;
    settings?: OrderSettings;
    now?: Date;
  },
): Promise<OrderSummaryOutput> {
  const confirmationId = input.confirmationId?.trim();
  if (!confirmationId) {
    throw new ServiceError(
      "CONFIRMATION_REQUIRED",
      400,
      "A confirmation_id from preview_order is required before placing an order.",
    );
  }

  const profile = await requireOnboardedProfile(db, userId);
  const cfg = resolveOrderSettings(input.settings);
  const now = input.now ?? new Date();
  const ackArg = input.acknowledgementId?.trim() || null;

  const txResult = await db.transaction(async (tx) => {
    // 1. Single atomic conditional UPDATE to consume the confirmation
    const consumedRes = await tx.execute(sql`
      UPDATE order_confirmations c
      SET consumed_at = ${now}
      WHERE c.id = ${confirmationId}
        AND c.user_id = ${userId}
        AND c.consumed_at IS NULL
        AND c.superseded_at IS NULL
        AND c.expires_at > ${now}
        AND c.cart_version = (SELECT version FROM carts WHERE id = c.cart_id)
        AND (
          (NOT c.requires_high_value_ack AND NOT c.requires_over_limit_ack)
          OR c.ack_id = ${ackArg}
        )
      RETURNING c.*
    `);

    if (consumedRes.rows.length === 0) {
      const [existing] = await tx
        .select()
        .from(orderConfirmations)
        .where(
          and(
            eq(orderConfirmations.id, confirmationId),
            eq(orderConfirmations.userId, userId),
          ),
        )
        .limit(1);

      if (!existing) {
        throw new ServiceError(
          "CONFIRMATION_INVALID",
          400,
          "Invalid confirmation_id. Call preview_order to get a fresh confirmation id.",
        );
      }

      if (existing.consumedAt !== null) {
        const [existingOrder] = await tx
          .select({ id: orders.id, number: orders.number })
          .from(orders)
          .where(eq(orders.confirmationId, existing.id))
          .limit(1);
        throw new ServiceError(
          "CONFIRMATION_USED",
          409,
          "This confirmation_id was already used to place an order.",
          existingOrder
            ? { order_id: existingOrder.id, display_number: `#T-${existingOrder.number}` }
            : undefined,
        );
      }

      if (existing.supersededAt !== null) {
        throw new ServiceError(
          "CART_CHANGED",
          409,
          "A newer order preview replaced this one. Use the latest confirmation_id from preview_order.",
        );
      }

      if (existing.expiresAt.getTime() <= now.getTime()) {
        throw new ServiceError(
          "CONFIRMATION_EXPIRED",
          409,
          "This order preview expired after 10 minutes. Call preview_order again.",
        );
      }

      if (existing.cartId) {
        const [cartRow] = await tx
          .select({ version: carts.version })
          .from(carts)
          .where(eq(carts.id, existing.cartId))
          .limit(1);
        if (!cartRow || cartRow.version !== existing.cartVersion) {
          throw new ServiceError(
            "CART_CHANGED",
            409,
            "Your cart changed after the preview was created. Call preview_order again.",
          );
        }
      }

      if (existing.requiresHighValueAck || existing.requiresOverLimitAck) {
        return {
          kind: "ack_required" as const,
          confirmationId: existing.id,
          code: existing.requiresHighValueAck
            ? ("HIGH_VALUE_ACK_REQUIRED" as const)
            : ("OVER_LIMIT_ACK_REQUIRED" as const),
          total: existing.total,
          limitAmount: existing.limitAmount,
        };
      }

      throw new ServiceError(
        "CONFIRMATION_INVALID",
        400,
        "Could not verify confirmation_id. Call preview_order again.",
      );
    }

    const [conf] = await tx
      .select()
      .from(orderConfirmations)
      .where(
        and(
          eq(orderConfirmations.id, confirmationId),
          eq(orderConfirmations.userId, userId),
        ),
      )
      .limit(1);

    if (!conf || !conf.cartId) {
      throw new ServiceError("CONFIRMATION_INVALID", 400, "Confirmation missing cart reference.");
    }

    const snapshot = conf.bill as BillSnapshot;
    const [cart] = await tx
      .select()
      .from(carts)
      .where(and(eq(carts.id, conf.cartId), eq(carts.userId, userId)))
      .for("update")
      .limit(1);

    if (!cart || !cart.restaurantId) {
      throw new ServiceError("CART_CHANGED", 409, "Cart is no longer available. Preview again.");
    }

    const [restaurant] = await tx
      .select()
      .from(restaurants)
      .where(eq(restaurants.id, cart.restaurantId))
      .limit(1);

    if (!restaurant || !restaurant.isOpen) {
      throw new ServiceError(
        "RESTAURANT_CLOSED",
        409,
        `${restaurant?.name ?? "This restaurant"} just closed and cannot accept orders.`,
      );
    }

    const rows = await tx
      .select({ item: cartItems, dish: dishes })
      .from(cartItems)
      .innerJoin(dishes, eq(cartItems.dishId, dishes.id))
      .where(eq(cartItems.cartId, cart.id));

    const mergedAvoid = mergeAvoidAllergens(
      profile.allergens,
      profile.avoidTerms,
      cart.avoidAllergens,
    );
    const ctx = {
      diet: profile.diet,
      allergens: mergedAvoid.allergens,
      avoidTerms: mergedAvoid.avoidTerms,
    };

    const placeMemberIds = Array.from(
      new Set(
        rows
          .map(({ item }) => item.memberId)
          .filter((id): id is string => Boolean(id)),
      ),
    );
    const placeMemberMap = new Map<
      string,
      { displayName: string; diet: "veg" | "jain" | "eggetarian" | "nonveg"; allergens: string[] }
    >();
    if (placeMemberIds.length > 0) {
      const mRows = await tx
        .select()
        .from(groupMembers)
        .where(inArray(groupMembers.id, placeMemberIds));
      for (const m of mRows) {
        placeMemberMap.set(m.id, {
          displayName: m.displayName,
          diet: m.diet,
          allergens: m.allergens,
        });
      }
    }

    for (const { item, dish } of rows) {
      const member = item.memberId ? placeMemberMap.get(item.memberId) : undefined;
      const lineCtx = member
        ? { diet: member.diet, allergens: member.allergens, avoidTerms: [] as string[] }
        : ctx;
      const check = checkDish(
        {
          name: dish.name,
          vegType: dish.vegType as VegType,
          jainFriendly: dish.jainFriendly,
          allergens: dish.allergens,
        },
        lineCtx,
      );
      if (!check.ok) {
        const reasons = formatViolationReasons(lineCtx.diet, check.violations);
        const who = member ? `${member.displayName}'s choice ` : "";
        throw new ServiceError(
          violationErrorCode(check.violations),
          400,
          `${who}${dish.name} is blocked: ${reasons.join(", ")}. Remove it before ordering.`,
        );
      }
    }

    const recomputedBill = computeBill(
      rows.map(({ item, dish }) => ({
        unitPrice: dish.price,
        quantity: item.quantity,
      })),
      cfg,
    );
    const addressText = profile.addressText ?? `City centre, ${profile.city}`;
    const recomputedHash = computeCartHash({
      restaurantId: restaurant.id,
      lines: rows.map(({ item, dish }) => ({
        dishId: dish.id,
        quantity: item.quantity,
        unitPrice: dish.price,
        memberId: item.memberId,
      })),
      subtotal: recomputedBill.subtotal,
      deliveryCharge: recomputedBill.deliveryCharge,
      tax: recomputedBill.tax,
      total: recomputedBill.total,
      addressText,
    });

    if (recomputedHash !== conf.cartHash) {
      throw new ServiceError(
        "CART_CHANGED",
        409,
        "Your cart or delivery address changed after preview. Call preview_order again.",
      );
    }

    const timeline = buildOrderTimeline(
      now,
      snapshot.prep_minutes,
      snapshot.travel_minutes,
      cfg.simSpeed,
    );

    const orderId = generateOpaqueId("ord_");
    const [insertedOrder] = await tx
      .insert(orders)
      .values({
        id: orderId,
        userId,
        restaurantId: restaurant.id,
        confirmationId: conf.id,
        groupId: cart.groupId,
        addressText,
        lat: snapshot.lat,
        lng: snapshot.lng,
        subtotal: conf.subtotal,
        deliveryCharge: conf.deliveryCharge,
        tax: conf.tax,
        total: conf.total,
        prepMinutes: snapshot.prep_minutes,
        travelMinutes: snapshot.travel_minutes,
        etaMinutes: snapshot.eta_minutes,
        placedAt: timeline.placedAt,
        acceptedAt: timeline.acceptedAt,
        preparingAt: timeline.preparingAt,
        outForDeliveryAt: timeline.outForDeliveryAt,
        deliveredAt: timeline.deliveredAt,
        createdAt: now,
      })
      .returning();

    if (!insertedOrder) {
      throw new ServiceError("INTERNAL_ERROR", 500, "Could not create order.");
    }

    const insertedItems = await tx
      .insert(orderItems)
      .values(
        snapshot.lines.map((line) => ({
          id: generateOpaqueId("oi_"),
          orderId: insertedOrder.id,
          dishId: line.dish_id,
          dishName: line.dish_name,
          unitPrice: line.unit_price,
          quantity: line.quantity,
          memberId: line.member_id,
          memberName: line.member_name,
          createdAt: now,
        })),
      )
      .returning();

    await tx
      .insert(orderEvents)
      .values({
        orderId: insertedOrder.id,
        status: "PLACED",
        at: timeline.placedAt,
      })
      .onConflictDoNothing({
        target: [orderEvents.orderId, orderEvents.status],
      });

    await tx
      .update(carts)
      .set({
        status: "ordered",
        version: sql`${carts.version} + 1`,
        updatedAt: now,
      })
      .where(eq(carts.id, cart.id));

    if (cart.groupId) {
      await tx
        .update(groupOrders)
        .set({
          status: "ordered",
          orderId: insertedOrder.id,
          version: sql`${groupOrders.version} + 1`,
          updatedAt: now,
        })
        .where(eq(groupOrders.id, cart.groupId));
    }

    return {
      kind: "created" as const,
      order: insertedOrder,
      restaurantName: restaurant.name,
      items: insertedItems,
    };
  });

  if (txResult.kind === "ack_required") {
    const generatedAck = generateAcknowledgementId();
    const ackRes = await db.execute(sql`
      UPDATE order_confirmations
      SET ack_id = COALESCE(ack_id, ${generatedAck})
      WHERE id = ${txResult.confirmationId} AND user_id = ${userId}
      RETURNING ack_id
    `);
    const ackId = String(
      (ackRes.rows[0] as { ack_id?: string } | undefined)?.ack_id ??
        generatedAck,
    );

    const message =
      txResult.code === "HIGH_VALUE_ACK_REQUIRED"
        ? `Order total ₹${txResult.total} is above ₹${cfg.highValueLimit}. Confirm this amount with the customer, then call place_order again with acknowledgement_id.`
        : `Order total ₹${txResult.total} is above your limit of ₹${txResult.limitAmount}. Confirm this amount with the customer, then call place_order again with acknowledgement_id.`;

    throw new ServiceError(txResult.code, 409, message, {
      acknowledgement_id: ackId,
      total: txResult.total,
      limit_amount: txResult.limitAmount,
      high_value_limit: cfg.highValueLimit,
    });
  }

  const events = await syncOrderEvents(db, txResult.order, now);
  return buildOrderSummary(
    txResult.order,
    txResult.restaurantName,
    txResult.items,
    events,
    now,
  );
}

export async function listOrders(
  db: AppDb,
  userId: string,
  now: Date = new Date(),
): Promise<OrderSummaryOutput[]> {
  const orderRows = await db
    .select({
      order: orders,
      restaurantName: restaurants.name,
    })
    .from(orders)
    .innerJoin(restaurants, eq(orders.restaurantId, restaurants.id))
    .where(eq(orders.userId, userId))
    .orderBy(desc(orders.createdAt));

  if (orderRows.length === 0) {
    return [];
  }

  const orderIds = orderRows.map((r) => r.order.id);
  const [allItems, allEvents] = await Promise.all([
    db
      .select()
      .from(orderItems)
      .where(inArray(orderItems.orderId, orderIds)),
    db
      .select()
      .from(orderEvents)
      .where(inArray(orderEvents.orderId, orderIds)),
  ]);

  const itemsByOrder = new Map<string, (typeof orderItems.$inferSelect)[]>();
  for (const item of allItems) {
    const list = itemsByOrder.get(item.orderId) ?? [];
    list.push(item);
    itemsByOrder.set(item.orderId, list);
  }

  const eventsByOrder = new Map<string, (typeof orderEvents.$inferSelect)[]>();
  for (const ev of allEvents) {
    const list = eventsByOrder.get(ev.orderId) ?? [];
    list.push(ev);
    eventsByOrder.set(ev.orderId, list);
  }

  const missingValues: { orderId: string; status: OrderStatus; at: Date }[] = [];
  for (const { order } of orderRows) {
    const reached = getReachedOrderEvents(
      {
        placedAt: order.placedAt,
        acceptedAt: order.acceptedAt,
        preparingAt: order.preparingAt,
        outForDeliveryAt: order.outForDeliveryAt,
        deliveredAt: order.deliveredAt,
        cancelledAt: order.cancelledAt,
        etaMinutes: order.etaMinutes,
      },
      now,
    );
    const existing = new Set((eventsByOrder.get(order.id) ?? []).map((e) => e.status));
    for (const ev of reached) {
      if (!existing.has(ev.status)) {
        missingValues.push({
          orderId: order.id,
          status: ev.status,
          at: ev.at,
        });
      }
    }
  }

  if (missingValues.length > 0) {
    await db
      .insert(orderEvents)
      .values(missingValues)
      .onConflictDoNothing({
        target: [orderEvents.orderId, orderEvents.status],
      });

    const refreshedEvents = await db
      .select()
      .from(orderEvents)
      .where(inArray(orderEvents.orderId, orderIds));

    eventsByOrder.clear();
    for (const ev of refreshedEvents) {
      const list = eventsByOrder.get(ev.orderId) ?? [];
      list.push(ev);
      eventsByOrder.set(ev.orderId, list);
    }
  }

  return orderRows.map(({ order, restaurantName }) => {
    const items = itemsByOrder.get(order.id) ?? [];
    const evs = eventsByOrder.get(order.id) ?? [];
    evs.sort((a, b) => a.at.getTime() - b.at.getTime() || a.id - b.id);
    return buildOrderSummary(
      order,
      restaurantName,
      items,
      evs.map((e) => ({ id: e.id, status: e.status as OrderStatus, at: e.at })),
      now,
    );
  });
}

export async function trackOrder(
  db: AppDb,
  userId: string,
  orderId?: string,
  now: Date = new Date(),
): Promise<OrderSummaryOutput> {
  const query = orderId
    ? and(eq(orders.id, orderId), eq(orders.userId, userId))
    : eq(orders.userId, userId);

  const [row] = await db
    .select({
      order: orders,
      restaurantName: restaurants.name,
    })
    .from(orders)
    .innerJoin(restaurants, eq(orders.restaurantId, restaurants.id))
    .where(query)
    .orderBy(desc(orders.createdAt))
    .limit(1);

  if (!row) {
    throw new ServiceError("ORDER_NOT_FOUND", 404, "Order not found.");
  }

  const items = await db
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, row.order.id));
  const events = await syncOrderEvents(db, row.order, now);

  return buildOrderSummary(row.order, row.restaurantName, items, events, now);
}

export async function cancelOrder(
  db: AppDb,
  userId: string,
  orderId: string,
  now: Date = new Date(),
): Promise<OrderSummaryOutput> {
  // Single atomic conditional update: succeeds only before out_for_delivery_at
  const res = await db.execute(sql`
    UPDATE orders
    SET cancelled_at = ${now}
    WHERE id = ${orderId}
      AND user_id = ${userId}
      AND cancelled_at IS NULL
      AND out_for_delivery_at > ${now}
    RETURNING id
  `);

  if (res.rows.length === 0) {
    const [existing] = await db
      .select({ id: orders.id, cancelledAt: orders.cancelledAt })
      .from(orders)
      .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
      .limit(1);

    if (!existing) {
      throw new ServiceError("ORDER_NOT_FOUND", 404, "Order not found.");
    }

    const message =
      existing.cancelledAt !== null
        ? "This order was already cancelled."
        : "This order is already on its way and can't be cancelled.";
    throw new ServiceError("CANCEL_NOT_ALLOWED", 409, message);
  }

  return trackOrder(db, userId, orderId, now);
}

export async function getNewOrderEvents(
  db: AppDb,
  userId: string,
  orderId: string,
  now: Date = new Date(),
): Promise<{
  order: OrderSummaryOutput;
  events: { id: number; status: OrderStatus; at: string }[];
}> {
  const [row] = await db
    .select({
      order: orders,
      restaurantName: restaurants.name,
    })
    .from(orders)
    .innerJoin(restaurants, eq(orders.restaurantId, restaurants.id))
    .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
    .limit(1);

  if (!row) {
    throw new ServiceError("ORDER_NOT_FOUND", 404, "Order not found.");
  }

  const synced = await syncOrderEvents(db, row.order, now);
  const items = await db
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, row.order.id));
  const summary = buildOrderSummary(row.order, row.restaurantName, items, synced, now);

  return {
    order: summary,
    events: synced.map((e) => ({
      id: e.id,
      status: e.status,
      at: e.at.toISOString(),
    })),
  };
}

export async function ensureOrderHasNoActiveCartConflict(
  db: AppDb,
  userId: string,
): Promise<boolean> {
  const [open] = await db
    .select({ id: carts.id })
    .from(carts)
    .where(and(eq(carts.userId, userId), eq(carts.status, "open"), isNull(carts.groupId)))
    .limit(1);
  return Boolean(open);
}
