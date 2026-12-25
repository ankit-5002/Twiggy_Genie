import { and, asc, eq, sql } from "drizzle-orm";
import type { AppDb } from "@/db/client";
import {
  cartItems,
  carts,
  dishes,
  groupItems,
  groupMembers,
  groupOrders,
  restaurants,
} from "@/db/schema";
import { type Diet, type VegType } from "@/domain/constants";
import { checkDish, normalizeAllergenList, normalizeDiet } from "@/domain/rules";
import { sanitizeUntrusted } from "@/domain/sanitize";
import { generateOpaqueId, hashToken } from "@/domain/tokens";
import { formatViolationReasons, violationErrorCode } from "./cart";
import { requireOnboardedProfile } from "./catalogue";
import { ServiceError } from "./errors";

export const GROUP_TTL_MS = 3 * 60 * 60 * 1000; // 3 hours

export interface GroupViewer {
  hostUserId?: string | null;
  guestSecret?: string | null;
}

export interface GroupDishView {
  id: string;
  name: string;
  veg_type: VegType;
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
  eligible: boolean;
  blocked_reasons: string[];
}

export interface GroupMemberView {
  id: string;
  display_name: string;
  is_host: boolean;
  diet: Diet;
  allergens: string[];
  items: {
    id: string;
    dish_id: string;
    dish_name: string;
    veg_type: VegType;
    unit_price: number;
    quantity: number;
    line_total: number;
  }[];
  subtotal: number;
}

export interface GroupViewOutput {
  id: string;
  status: "open" | "locked" | "ordered" | "closed";
  expired: boolean;
  version: number;
  expires_at: string;
  order_id: string | null;
  is_host: boolean;
  my_member: {
    id: string;
    display_name: string;
    diet: Diet;
    allergens: string[];
  } | null;
  restaurant: {
    id: string;
    name: string;
    city: string;
    cuisine: string;
    is_open: boolean;
    open_hours: string;
    description: { text: string; flagged: boolean };
  };
  members: GroupMemberView[];
  menu: GroupDishView[];
  item_count: number;
  subtotal: number;
}

async function resolveGroupByToken(db: AppDb, token: string) {
  const tokenHash = hashToken(token);
  const [group] = await db
    .select()
    .from(groupOrders)
    .where(eq(groupOrders.tokenHash, tokenHash))
    .limit(1);
  if (!group) {
    throw new ServiceError("NOT_FOUND", 404, "This group order is no longer open.");
  }
  return group;
}

function isGroupExpired(group: { expiresAt: Date; status: string }, now = new Date()): boolean {
  return group.status !== "ordered" && group.expiresAt.getTime() <= now.getTime();
}

export async function createGroupOrder(
  db: AppDb,
  hostUserId: string,
  hostName: string,
  restaurantId: string,
): Promise<{ group_id: string; token: string; expires_at: string; share_path: string }> {
  const profile = await requireOnboardedProfile(db, hostUserId);
  const [restaurant] = await db
    .select()
    .from(restaurants)
    .where(eq(restaurants.id, restaurantId))
    .limit(1);

  if (!restaurant) {
    throw new ServiceError("NOT_FOUND", 404, "Restaurant not found.");
  }
  if (!restaurant.isOpen) {
    throw new ServiceError(
      "RESTAURANT_CLOSED",
      409,
      `${restaurant.name} is currently closed and cannot start a group order.`,
    );
  }

  const rawToken = generateOpaqueId("g_");
  const tokenHash = hashToken(rawToken);
  const groupId = generateOpaqueId("grp_");
  const hostMemberId = generateOpaqueId("mem_");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + GROUP_TTL_MS);

  await db.transaction(async (tx) => {
    await tx.insert(groupOrders).values({
      id: groupId,
      hostUserId,
      restaurantId: restaurant.id,
      tokenHash,
      status: "open",
      version: 1,
      expiresAt,
      createdAt: now,
      updatedAt: now,
    });

    await tx.insert(groupMembers).values({
      id: hostMemberId,
      groupId,
      userId: hostUserId,
      isHost: true,
      displayName: hostName.trim().slice(0, 40) || "Host",
      diet: profile.diet,
      allergens: profile.allergens,
      guestSecretHash: null,
      createdAt: now,
    });
  });

  return {
    group_id: groupId,
    token: rawToken,
    expires_at: expiresAt.toISOString(),
    share_path: `/g/${rawToken}`,
  };
}

/**
 * Creates a group order using either the given restaurantId or the host's
 * current open cart restaurant, copying any existing cart items from that
 * restaurant into the group under the host's member row.
 */
export async function createGroupOrderFromCart(
  db: AppDb,
  hostUserId: string,
  hostName: string,
  restaurantId?: string,
): Promise<{
  group_id: string;
  token: string;
  expires_at: string;
  share_path: string;
  restaurant_id: string;
  restaurant_name: string;
  copied_item_count: number;
}> {
  const [openCart] = await db
    .select()
    .from(carts)
    .where(and(eq(carts.userId, hostUserId), eq(carts.status, "open")))
    .limit(1);

  const targetRestaurantId = restaurantId?.trim() || openCart?.restaurantId || null;
  if (!targetRestaurantId) {
    throw new ServiceError(
      "CART_EMPTY",
      400,
      "Add a dish or choose a restaurant before creating a group order link.",
    );
  }

  const [restaurant] = await db
    .select()
    .from(restaurants)
    .where(eq(restaurants.id, targetRestaurantId))
    .limit(1);
  if (!restaurant) {
    throw new ServiceError("NOT_FOUND", 404, "Restaurant not found.");
  }

  const created = await createGroupOrder(db, hostUserId, hostName, restaurant.id);
  let copiedCount = 0;

  if (openCart && openCart.restaurantId === restaurant.id) {
    const existingItems = await db
      .select({ item: cartItems, dish: dishes })
      .from(cartItems)
      .innerJoin(dishes, eq(cartItems.dishId, dishes.id))
      .where(eq(cartItems.cartId, openCart.id));

    if (existingItems.length > 0) {
      const profile = await requireOnboardedProfile(db, hostUserId);
      const [hostMember] = await db
        .select()
        .from(groupMembers)
        .where(
          and(
            eq(groupMembers.groupId, created.group_id),
            eq(groupMembers.userId, hostUserId),
            eq(groupMembers.isHost, true),
          ),
        )
        .limit(1);

      if (hostMember) {
        const now = new Date();
        const safeItems = existingItems.filter(
          ({ dish }) =>
            checkDish(
              {
                name: dish.name,
                vegType: dish.vegType as VegType,
                jainFriendly: dish.jainFriendly,
                allergens: dish.allergens,
              },
              {
                diet: profile.diet,
                allergens: profile.allergens,
                avoidTerms: profile.avoidTerms,
              },
            ).ok,
        );
        if (safeItems.length > 0) {
          await db.transaction(async (tx) => {
            await tx.insert(groupItems).values(
              safeItems.map(({ item }) => ({
                id: generateOpaqueId("gi_"),
                groupId: created.group_id,
                memberId: hostMember.id,
                dishId: item.dishId,
                quantity: item.quantity,
                createdAt: now,
                updatedAt: now,
              })),
            );
            await tx
              .update(groupOrders)
              .set({ version: sql`${groupOrders.version} + 1`, updatedAt: now })
              .where(eq(groupOrders.id, created.group_id));
          });
          copiedCount = safeItems.reduce((sum, x) => sum + x.item.quantity, 0);
        }
      }
    }
  }

  return {
    ...created,
    restaurant_id: restaurant.id,
    restaurant_name: restaurant.name,
    copied_item_count: copiedCount,
  };
}

export async function getGroupView(
  db: AppDb,
  token: string,
  viewer: GroupViewer,
): Promise<GroupViewOutput> {
  const group = await resolveGroupByToken(db, token);
  const expired = isGroupExpired(group);
  const isHost = Boolean(viewer.hostUserId && viewer.hostUserId === group.hostUserId);

  const [restaurant] = await db
    .select()
    .from(restaurants)
    .where(eq(restaurants.id, group.restaurantId))
    .limit(1);
  if (!restaurant) {
    throw new ServiceError("NOT_FOUND", 404, "Restaurant not found.");
  }

  const memberRows = await db
    .select()
    .from(groupMembers)
    .where(eq(groupMembers.groupId, group.id))
    .orderBy(asc(groupMembers.createdAt));

  let myMember = isHost
    ? memberRows.find((m) => m.isHost && m.userId === viewer.hostUserId) ?? null
    : null;

  if (!myMember && viewer.guestSecret) {
    const secretHash = hashToken(viewer.guestSecret);
    myMember = memberRows.find((m) => m.guestSecretHash === secretHash) ?? null;
  }

  const itemRows = await db
    .select({ item: groupItems, dish: dishes })
    .from(groupItems)
    .innerJoin(dishes, eq(groupItems.dishId, dishes.id))
    .where(eq(groupItems.groupId, group.id))
    .orderBy(asc(groupItems.createdAt));

  const itemsByMember = new Map<string, GroupMemberView["items"]>();
  let totalCount = 0;
  let totalSubtotal = 0;

  for (const { item, dish } of itemRows) {
    const lineTotal = dish.price * item.quantity;
    totalCount += item.quantity;
    totalSubtotal += lineTotal;
    const list = itemsByMember.get(item.memberId) ?? [];
    list.push({
      id: item.id,
      dish_id: dish.id,
      dish_name: dish.name,
      veg_type: dish.vegType as VegType,
      unit_price: dish.price,
      quantity: item.quantity,
      line_total: lineTotal,
    });
    itemsByMember.set(item.memberId, list);
  }

  const members: GroupMemberView[] = memberRows.map((m) => {
    const list = itemsByMember.get(m.id) ?? [];
    return {
      id: m.id,
      display_name: m.displayName,
      is_host: m.isHost,
      diet: m.diet,
      allergens: m.allergens,
      items: list,
      subtotal: list.reduce((sum, i) => sum + i.line_total, 0),
    };
  });

  const dishRows = await db
    .select()
    .from(dishes)
    .where(eq(dishes.restaurantId, restaurant.id))
    .orderBy(asc(dishes.name));

  const filterCtx = myMember
    ? { diet: myMember.diet, allergens: myMember.allergens, avoidTerms: [] as string[] }
    : null;

  const menu: GroupDishView[] = dishRows.map((d) => {
    const check = filterCtx
      ? checkDish(
          {
            name: d.name,
            vegType: d.vegType as VegType,
            jainFriendly: d.jainFriendly,
            allergens: d.allergens,
          },
          filterCtx,
        )
      : { ok: true, violations: [] };
    return {
      id: d.id,
      name: d.name,
      veg_type: d.vegType as VegType,
      jain_friendly: d.jainFriendly,
      spice_level: d.spiceLevel,
      allergens: d.allergens,
      price: d.price,
      prep_minutes: d.prepMinutes,
      rating: d.rating,
      eligible: check.ok,
      blocked_reasons:
        check.ok || !filterCtx ? [] : formatViolationReasons(filterCtx.diet, check.violations),
    };
  });

  const sanitizedDesc = sanitizeUntrusted(restaurant.description);

  return {
    id: group.id,
    status: group.status,
    expired,
    version: group.version,
    expires_at: group.expiresAt.toISOString(),
    order_id: group.orderId,
    is_host: isHost,
    my_member: myMember
      ? {
          id: myMember.id,
          display_name: myMember.displayName,
          diet: myMember.diet,
          allergens: myMember.allergens,
        }
      : null,
    restaurant: {
      id: restaurant.id,
      name: restaurant.name,
      city: restaurant.city,
      cuisine: restaurant.cuisine,
      is_open: restaurant.isOpen,
      open_hours: restaurant.openHours,
      description: {
        text: sanitizedDesc.flagged ? "" : sanitizedDesc.text,
        flagged: sanitizedDesc.flagged,
      },
    },
    members,
    menu,
    item_count: totalCount,
    subtotal: totalSubtotal,
  };
}

export async function getGroupVersion(
  db: AppDb,
  token: string,
): Promise<{ version: number; status: string; order_id: string | null; expired: boolean }> {
  const group = await resolveGroupByToken(db, token);
  return {
    version: group.version,
    status: group.status,
    order_id: group.orderId,
    expired: isGroupExpired(group),
  };
}

export async function joinGroupAsGuest(
  db: AppDb,
  token: string,
  input: { displayName: string; diet: string; allergens: readonly string[] },
): Promise<{ member_id: string; guest_secret: string }> {
  const group = await resolveGroupByToken(db, token);
  if (isGroupExpired(group) || group.status === "closed" || group.status === "ordered") {
    throw new ServiceError("GROUP_EXPIRED", 410, "This group order is no longer open.");
  }
  if (group.status === "locked") {
    throw new ServiceError("GROUP_LOCKED", 409, "The host has locked this order.");
  }

  const displayName = input.displayName.trim().slice(0, 40);
  if (!displayName) {
    throw new ServiceError("VALIDATION_ERROR", 400, "Enter a name to continue.");
  }
  const diet = normalizeDiet(input.diet);
  if (!diet) {
    throw new ServiceError("VALIDATION_ERROR", 400, "Choose a valid diet.");
  }
  const { allergens } = normalizeAllergenList(input.allergens);

  const memberId = generateOpaqueId("mem_");
  const guestSecret = generateOpaqueId("gs_");
  const guestSecretHash = hashToken(guestSecret);
  const now = new Date();

  await db.transaction(async (tx) => {
    await tx.insert(groupMembers).values({
      id: memberId,
      groupId: group.id,
      userId: null,
      isHost: false,
      displayName,
      diet,
      allergens,
      guestSecretHash,
      createdAt: now,
    });
    await tx
      .update(groupOrders)
      .set({ version: sql`${groupOrders.version} + 1`, updatedAt: now })
      .where(eq(groupOrders.id, group.id));
  });

  return { member_id: memberId, guest_secret: guestSecret };
}

async function resolveActorMember(
  db: AppDb,
  groupId: string,
  viewer: GroupViewer,
) {
  if (viewer.hostUserId) {
    const [hostRow] = await db
      .select()
      .from(groupMembers)
      .where(
        and(
          eq(groupMembers.groupId, groupId),
          eq(groupMembers.userId, viewer.hostUserId),
        ),
      )
      .limit(1);
    if (hostRow) return hostRow;
  }
  if (viewer.guestSecret) {
    const secretHash = hashToken(viewer.guestSecret);
    const [guestRow] = await db
      .select()
      .from(groupMembers)
      .where(
        and(
          eq(groupMembers.groupId, groupId),
          eq(groupMembers.guestSecretHash, secretHash),
        ),
      )
      .limit(1);
    if (guestRow) return guestRow;
  }
  return null;
}

export async function setGroupItemQuantity(
  db: AppDb,
  token: string,
  viewer: GroupViewer,
  input: { dishId: string; quantity: number; mode: "add" | "set" },
): Promise<{ ok: true; version: number }> {
  const group = await resolveGroupByToken(db, token);
  if (isGroupExpired(group) || group.status === "closed" || group.status === "ordered") {
    throw new ServiceError("GROUP_EXPIRED", 410, "This group order is no longer open.");
  }
  if (group.status === "locked") {
    throw new ServiceError("GROUP_LOCKED", 409, "The host has locked this order.");
  }

  const member = await resolveActorMember(db, group.id, viewer);
  if (!member) {
    throw new ServiceError("UNAUTHORIZED", 401, "Join the group with your name first.");
  }

  if (!Number.isInteger(input.quantity) || input.quantity < 0 || input.quantity > 20) {
    throw new ServiceError("QUANTITY_INVALID", 400, "Quantity must be between 0 and 20.");
  }

  const [dish] = await db
    .select()
    .from(dishes)
    .where(and(eq(dishes.id, input.dishId), eq(dishes.restaurantId, group.restaurantId)))
    .limit(1);

  if (!dish) {
    throw new ServiceError("DISH_NOT_FOUND", 404, "Dish not found at this restaurant.");
  }

  // Enforce the MEMBER's own diet & allergens (not the host's!)
  if (input.quantity > 0) {
    const check = checkDish(
      {
        name: dish.name,
        vegType: dish.vegType as VegType,
        jainFriendly: dish.jainFriendly,
        allergens: dish.allergens,
      },
      { diet: member.diet, allergens: member.allergens, avoidTerms: [] },
    );
    if (!check.ok) {
      const reasons = formatViolationReasons(member.diet, check.violations);
      throw new ServiceError(
        violationErrorCode(check.violations),
        400,
        `${dish.name} is blocked for ${member.displayName}: ${reasons.join(", ")}.`,
      );
    }
  }

  const now = new Date();
  const nextVersion = await db.transaction(async (tx) => {
    const [existing] = await tx
      .select()
      .from(groupItems)
      .where(
        and(
          eq(groupItems.groupId, group.id),
          eq(groupItems.memberId, member.id),
          eq(groupItems.dishId, dish.id),
        ),
      )
      .limit(1);

    const targetQty =
      input.mode === "add" && existing ? existing.quantity + input.quantity : input.quantity;
    if (targetQty > 20) {
      throw new ServiceError("QUANTITY_INVALID", 400, "Maximum 20 per dish per person.");
    }

    if (targetQty <= 0) {
      if (existing) {
        await tx.delete(groupItems).where(eq(groupItems.id, existing.id));
      }
    } else if (existing) {
      await tx
        .update(groupItems)
        .set({ quantity: targetQty, updatedAt: now })
        .where(eq(groupItems.id, existing.id));
    } else {
      await tx.insert(groupItems).values({
        id: generateOpaqueId("gi_"),
        groupId: group.id,
        memberId: member.id,
        dishId: dish.id,
        quantity: targetQty,
        createdAt: now,
        updatedAt: now,
      });
    }

    const [updated] = await tx
      .update(groupOrders)
      .set({ version: sql`${groupOrders.version} + 1`, updatedAt: now })
      .where(eq(groupOrders.id, group.id))
      .returning({ version: groupOrders.version });
    return updated?.version ?? group.version + 1;
  });

  return { ok: true, version: nextVersion };
}

export async function removeGroupItem(
  db: AppDb,
  token: string,
  viewer: GroupViewer,
  itemId: string,
): Promise<{ ok: true; version: number }> {
  const group = await resolveGroupByToken(db, token);
  if (isGroupExpired(group) || group.status === "ordered" || group.status === "closed") {
    throw new ServiceError("GROUP_EXPIRED", 410, "This group order is no longer open.");
  }
  const isHost = Boolean(viewer.hostUserId && viewer.hostUserId === group.hostUserId);
  const member = await resolveActorMember(db, group.id, viewer);
  if (!isHost && !member) {
    throw new ServiceError("UNAUTHORIZED", 401, "Join the group first.");
  }

  const [item] = await db
    .select()
    .from(groupItems)
    .where(and(eq(groupItems.id, itemId), eq(groupItems.groupId, group.id)))
    .limit(1);

  if (!item) {
    throw new ServiceError("NOT_FOUND", 404, "Group item not found.");
  }
  if (!isHost && item.memberId !== member?.id) {
    throw new ServiceError("FORBIDDEN", 403, "You can only remove your own items.");
  }

  const now = new Date();
  const nextVersion = await db.transaction(async (tx) => {
    await tx.delete(groupItems).where(eq(groupItems.id, item.id));
    const [updated] = await tx
      .update(groupOrders)
      .set({ version: sql`${groupOrders.version} + 1`, updatedAt: now })
      .where(eq(groupOrders.id, group.id))
      .returning({ version: groupOrders.version });
    return updated?.version ?? group.version + 1;
  });

  return { ok: true, version: nextVersion };
}

export async function setGroupLocked(
  db: AppDb,
  hostUserId: string,
  token: string,
  locked: boolean,
): Promise<{ status: "open" | "locked"; version: number }> {
  const group = await resolveGroupByToken(db, token);
  if (group.hostUserId !== hostUserId) {
    throw new ServiceError("FORBIDDEN", 403, "Only the host can lock or unlock this group.");
  }
  if (isGroupExpired(group) || group.status === "ordered" || group.status === "closed") {
    throw new ServiceError("GROUP_EXPIRED", 410, "This group order is no longer open.");
  }

  const nextStatus = locked ? "locked" : "open";
  const [updated] = await db
    .update(groupOrders)
    .set({
      status: nextStatus,
      version: sql`${groupOrders.version} + 1`,
      updatedAt: new Date(),
    })
    .where(eq(groupOrders.id, group.id))
    .returning({ version: groupOrders.version });

  return { status: nextStatus, version: updated?.version ?? group.version + 1 };
}

export async function checkoutGroupToCart(
  db: AppDb,
  hostUserId: string,
  token: string,
): Promise<{ cart_id: string; item_count: number }> {
  const group = await resolveGroupByToken(db, token);
  if (group.hostUserId !== hostUserId) {
    throw new ServiceError("FORBIDDEN", 403, "Only the host can place the group order.");
  }
  if (isGroupExpired(group) || group.status === "closed" || group.status === "ordered") {
    throw new ServiceError("GROUP_EXPIRED", 410, "This group order is no longer open.");
  }

  const items = await db
    .select({ item: groupItems, member: groupMembers, dish: dishes })
    .from(groupItems)
    .innerJoin(groupMembers, eq(groupItems.memberId, groupMembers.id))
    .innerJoin(dishes, eq(groupItems.dishId, dishes.id))
    .where(eq(groupItems.groupId, group.id));

  if (items.length === 0) {
    throw new ServiceError("CART_EMPTY", 400, "No items have been added to the group yet.");
  }

  // Re-verify every line against its owning member before building the cart.
  for (const { member, dish } of items) {
    const check = checkDish(
      {
        name: dish.name,
        vegType: dish.vegType as VegType,
        jainFriendly: dish.jainFriendly,
        allergens: dish.allergens,
      },
      { diet: member.diet, allergens: member.allergens, avoidTerms: [] },
    );
    if (!check.ok) {
      const reasons = formatViolationReasons(member.diet, check.violations);
      throw new ServiceError(
        violationErrorCode(check.violations),
        400,
        `${member.displayName}'s ${dish.name} is blocked: ${reasons.join(", ")}.`,
      );
    }
  }

  const now = new Date();
  return db.transaction(async (tx) => {
    const [existingCart] = await tx
      .select()
      .from(carts)
      .where(and(eq(carts.userId, hostUserId), eq(carts.status, "open")))
      .for("update")
      .limit(1);

    let cartId: string;
    if (existingCart) {
      cartId = existingCart.id;
      await tx.delete(cartItems).where(eq(cartItems.cartId, cartId));
      await tx
        .update(carts)
        .set({
          restaurantId: group.restaurantId,
          groupId: group.id,
          avoidAllergens: [],
          version: sql`${carts.version} + 1`,
          updatedAt: now,
        })
        .where(eq(carts.id, cartId));
    } else {
      cartId = generateOpaqueId("crt_");
      await tx.insert(carts).values({
        id: cartId,
        userId: hostUserId,
        restaurantId: group.restaurantId,
        groupId: group.id,
        status: "open",
        version: 1,
        avoidAllergens: [],
        createdAt: now,
        updatedAt: now,
      });
    }

    await tx.insert(cartItems).values(
      items.map(({ item }) => ({
        id: generateOpaqueId("ci_"),
        cartId,
        dishId: item.dishId,
        quantity: item.quantity,
        memberId: item.memberId,
        createdAt: now,
        updatedAt: now,
      })),
    );

    await tx
      .update(groupOrders)
      .set({ status: "locked", version: sql`${groupOrders.version} + 1`, updatedAt: now })
      .where(eq(groupOrders.id, group.id));

    return {
      cart_id: cartId,
      item_count: items.reduce((sum, x) => sum + x.item.quantity, 0),
    };
  });
}

export async function updateGroupMemberPreferences(
  db: AppDb,
  token: string,
  viewer: GroupViewer,
  input: {
    diet: string;
    allergens: readonly string[];
  },
): Promise<{
  ok: true;
  version: number;
  diet: Diet;
  allergens: string[];
  conflicting_items: string[];
}> {
  const group = await resolveGroupByToken(db, token);
  if (
    isGroupExpired(group) ||
    group.status === "closed" ||
    group.status === "ordered"
  ) {
    throw new ServiceError(
      "GROUP_EXPIRED",
      410,
      "This group order is no longer open.",
    );
  }
  if (group.status === "locked") {
    throw new ServiceError(
      "GROUP_LOCKED",
      409,
      "The host has locked this order.",
    );
  }

  const member = await resolveActorMember(db, group.id, viewer);
  if (!member) {
    throw new ServiceError(
      "UNAUTHORIZED",
      401,
      "Join the group with your name first.",
    );
  }

  const diet = normalizeDiet(input.diet);
  if (!diet) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      400,
      "Invalid diet choice. Pick veg, jain, eggetarian, or nonveg.",
    );
  }
  const normalized = normalizeAllergenList(input.allergens);
  const now = new Date();

  const nextVersion = await db.transaction(async (tx) => {
    await tx
      .update(groupMembers)
      .set({
        diet,
        allergens: normalized.allergens,
      })
      .where(
        and(eq(groupMembers.id, member.id), eq(groupMembers.groupId, group.id)),
      );

    const [updated] = await tx
      .update(groupOrders)
      .set({ version: sql`${groupOrders.version} + 1`, updatedAt: now })
      .where(eq(groupOrders.id, group.id))
      .returning({ version: groupOrders.version });

    return updated?.version ?? group.version + 1;
  });

  // Check whether any existing picked item now conflicts with the tighter rule
  const existing = await db
    .select({ dish: dishes })
    .from(groupItems)
    .innerJoin(dishes, eq(groupItems.dishId, dishes.id))
    .where(
      and(eq(groupItems.groupId, group.id), eq(groupItems.memberId, member.id)),
    );

  const conflicting: string[] = [];
  for (const { dish } of existing) {
    const check = checkDish(
      {
        name: dish.name,
        vegType: dish.vegType as VegType,
        jainFriendly: dish.jainFriendly,
        allergens: dish.allergens,
      },
      { diet, allergens: normalized.allergens, avoidTerms: [] },
    );
    if (!check.ok) {
      conflicting.push(dish.name);
    }
  }

  return {
    ok: true,
    version: nextVersion,
    diet,
    allergens: normalized.allergens,
    conflicting_items: conflicting,
  };
}
