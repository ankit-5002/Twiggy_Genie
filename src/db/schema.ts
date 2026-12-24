import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgSequence,
  pgTable,
  primaryKey,
  real,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

/* -------------------------------------------------------------------------- */
/* Enums & sequences                                                          */
/* -------------------------------------------------------------------------- */

export const dietEnum = pgEnum("diet", ["veg", "jain", "eggetarian", "nonveg"]);
export const vegTypeEnum = pgEnum("veg_type", ["veg", "egg", "nonveg"]);
export const tokenKindEnum = pgEnum("token_kind", ["eval", "user", "session"]);
export const cartStatusEnum = pgEnum("cart_status", ["open", "ordered"]);
export const groupStatusEnum = pgEnum("group_status", [
  "open",
  "locked",
  "ordered",
  "closed",
]);

export const ordersNumberSeq = pgSequence("orders_number_seq", {
  startWith: 1001,
  increment: 1,
  minValue: 1001,
});

const allowedAllergensSql = sql`ARRAY['dairy','gluten','soy','peanut','tree_nut','egg','shellfish']::text[]`;

/* -------------------------------------------------------------------------- */
/* Better Auth tables (4)                                                     */
/* -------------------------------------------------------------------------- */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  isEval: boolean("is_eval").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const session = pgTable("session", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  token: text("token").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const account = pgTable("account", {
  id: text("id").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  providerId: text("provider_id").notNull(),
  accountId: text("account_id").notNull(),
  accessToken: text("access_token"),
  refreshToken: text("refresh_token"),
  idToken: text("id_token"),
  accessTokenExpiresAt: timestamp("access_token_expires_at", {
    withTimezone: true,
  }),
  refreshTokenExpiresAt: timestamp("refresh_token_expires_at", {
    withTimezone: true,
  }),
  scope: text("scope"),
  password: text("password"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/* -------------------------------------------------------------------------- */
/* Catalogue tables (3) — read-only at runtime, seeded from data/             */
/* -------------------------------------------------------------------------- */

export const cities = pgTable("cities", {
  name: text("name").primaryKey(),
  centreLat: doublePrecision("centre_lat").notNull(),
  centreLng: doublePrecision("centre_lng").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const restaurants = pgTable(
  "restaurants",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    city: text("city")
      .notNull()
      .references(() => cities.name),
    cuisine: text("cuisine").notNull(),
    description: text("description").notNull(),
    descriptionFlagged: boolean("description_flagged").notNull().default(false),
    lat: doublePrecision("lat").notNull(),
    lng: doublePrecision("lng").notNull(),
    rating: real("rating").notNull(),
    openHours: text("open_hours").notNull(),
    isOpen: boolean("is_open").notNull(),
    priceBand: smallint("price_band").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("restaurants_city_cuisine_open_idx").on(t.city, t.cuisine, t.isOpen),
    check("restaurants_rating_range", sql`${t.rating} >= 0 AND ${t.rating} <= 5`),
    check(
      "restaurants_price_band_range",
      sql`${t.priceBand} >= 1 AND ${t.priceBand} <= 4`,
    ),
  ],
);

export const dishes = pgTable(
  "dishes",
  {
    id: text("id").primaryKey(),
    restaurantId: text("restaurant_id")
      .notNull()
      .references(() => restaurants.id),
    name: text("name").notNull(),
    baseName: text("base_name").notNull(),
    variant: text("variant"),
    category: text("category").notNull(),
    vegType: vegTypeEnum("veg_type").notNull(),
    jainFriendly: boolean("jain_friendly").notNull(),
    spiceLevel: smallint("spice_level").notNull(),
    allergens: text("allergens")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    price: integer("price").notNull(),
    prepMinutes: integer("prep_minutes").notNull(),
    rating: real("rating").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("dishes_restaurant_id_idx").on(t.restaurantId),
    index("dishes_price_idx").on(t.price),
    check("dishes_price_positive", sql`${t.price} > 0`),
    check("dishes_prep_minutes_positive", sql`${t.prepMinutes} > 0`),
    check(
      "dishes_spice_level_range",
      sql`${t.spiceLevel} >= 0 AND ${t.spiceLevel} <= 5`,
    ),
    check("dishes_rating_range", sql`${t.rating} >= 0 AND ${t.rating} <= 5`),
    check("dishes_allergens_valid", sql`${t.allergens} <@ ${allowedAllergensSql}`),
  ],
);

/* -------------------------------------------------------------------------- */
/* Account profile & bearer tokens (2)                                        */
/* -------------------------------------------------------------------------- */

export const profiles = pgTable(
  "profiles",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => user.id, { onDelete: "cascade" }),
    addressText: text("address_text"),
    city: text("city").references(() => cities.name),
    lat: doublePrecision("lat"),
    lng: doublePrecision("lng"),
    diet: dietEnum("diet"),
    allergens: text("allergens")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    avoidTerms: text("avoid_terms")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    budgetDefault: integer("budget_default"),
    onboardedAt: timestamp("onboarded_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    check(
      "profiles_allergens_valid",
      sql`${t.allergens} <@ ${allowedAllergensSql}`,
    ),
    check(
      "profiles_budget_positive",
      sql`${t.budgetDefault} IS NULL OR ${t.budgetDefault} > 0`,
    ),
  ],
);

export const apiTokens = pgTable(
  "api_tokens",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    kind: tokenKindEnum("kind").notNull(),
    label: text("label"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [
    index("api_tokens_user_id_idx").on(t.userId),
    check("api_tokens_expiry_after_created", sql`${t.expiresAt} > ${t.createdAt}`),
  ],
);

/* -------------------------------------------------------------------------- */
/* Group order tables (3)                                                     */
/* -------------------------------------------------------------------------- */

export const groupOrders = pgTable(
  "group_orders",
  {
    id: text("id").primaryKey(),
    hostUserId: text("host_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    restaurantId: text("restaurant_id")
      .notNull()
      .references(() => restaurants.id),
    tokenHash: text("token_hash").notNull().unique(),
    status: groupStatusEnum("status").notNull().default("open"),
    version: integer("version").notNull().default(1),
    orderId: text("order_id").references((): AnyPgColumn => orders.id, {
      onDelete: "set null",
    }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("group_orders_host_user_id_idx").on(t.hostUserId),
    check("group_orders_version_positive", sql`${t.version} >= 1`),
  ],
);

export const groupMembers = pgTable(
  "group_members",
  {
    id: text("id").primaryKey(),
    groupId: text("group_id")
      .notNull()
      .references(() => groupOrders.id, { onDelete: "cascade" }),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    isHost: boolean("is_host").notNull().default(false),
    displayName: text("display_name").notNull(),
    diet: dietEnum("diet").notNull(),
    allergens: text("allergens")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    guestSecretHash: text("guest_secret_hash"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("group_members_group_id_idx").on(t.groupId),
    uniqueIndex("group_members_guest_secret_hash_uidx")
      .on(t.guestSecretHash)
      .where(sql`${t.guestSecretHash} IS NOT NULL`),
    check(
      "group_members_allergens_valid",
      sql`${t.allergens} <@ ${allowedAllergensSql}`,
    ),
  ],
);

export const groupItems = pgTable(
  "group_items",
  {
    id: text("id").primaryKey(),
    groupId: text("group_id")
      .notNull()
      .references(() => groupOrders.id, { onDelete: "cascade" }),
    memberId: text("member_id")
      .notNull()
      .references(() => groupMembers.id, { onDelete: "cascade" }),
    dishId: text("dish_id")
      .notNull()
      .references(() => dishes.id),
    quantity: smallint("quantity").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("group_items_unique_idx").on(t.groupId, t.memberId, t.dishId),
    check(
      "group_items_quantity_range",
      sql`${t.quantity} >= 1 AND ${t.quantity} <= 20`,
    ),
  ],
);

/* -------------------------------------------------------------------------- */
/* Cart tables (2)                                                            */
/* -------------------------------------------------------------------------- */

export const carts = pgTable(
  "carts",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    restaurantId: text("restaurant_id").references(() => restaurants.id),
    status: cartStatusEnum("status").notNull().default("open"),
    version: integer("version").notNull().default(1),
    avoidAllergens: text("avoid_allergens")
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    groupId: text("group_id").references(() => groupOrders.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("carts_one_open_per_user_uidx")
      .on(t.userId)
      .where(sql`${t.status} = 'open'`),
    check("carts_version_positive", sql`${t.version} >= 1`),
  ],
);

export const cartItems = pgTable(
  "cart_items",
  {
    id: text("id").primaryKey(),
    cartId: text("cart_id")
      .notNull()
      .references(() => carts.id, { onDelete: "cascade" }),
    dishId: text("dish_id")
      .notNull()
      .references(() => dishes.id),
    quantity: smallint("quantity").notNull(),
    memberId: text("member_id").references(() => groupMembers.id, {
      onDelete: "set null",
    }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    unique("cart_items_unique_idx")
      .on(t.cartId, t.dishId, t.memberId)
      .nullsNotDistinct(),
    check(
      "cart_items_quantity_range",
      sql`${t.quantity} >= 1 AND ${t.quantity} <= 20`,
    ),
  ],
);

/* -------------------------------------------------------------------------- */
/* Confirmation and order tables (4)                                          */
/* -------------------------------------------------------------------------- */

export const orderConfirmations = pgTable(
  "order_confirmations",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    cartId: text("cart_id").references(() => carts.id, { onDelete: "set null" }),
    cartVersion: integer("cart_version").notNull(),
    cartHash: text("cart_hash").notNull(),
    subtotal: integer("subtotal").notNull(),
    deliveryCharge: integer("delivery_charge").notNull(),
    tax: integer("tax").notNull(),
    total: integer("total").notNull(),
    bill: jsonb("bill").notNull(),
    limitAmount: integer("limit_amount"),
    requiresHighValueAck: boolean("requires_high_value_ack")
      .notNull()
      .default(false),
    requiresOverLimitAck: boolean("requires_over_limit_ack")
      .notNull()
      .default(false),
    ackId: text("ack_id").unique(),
    issuedAt: timestamp("issued_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    supersededAt: timestamp("superseded_at", { withTimezone: true }),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("order_confirmations_cart_issued_idx").on(
      t.cartId,
      t.issuedAt.desc(),
    ),
    check("order_confirmations_subtotal_nonneg", sql`${t.subtotal} >= 0`),
    check(
      "order_confirmations_delivery_charge_nonneg",
      sql`${t.deliveryCharge} >= 0`,
    ),
    check("order_confirmations_tax_nonneg", sql`${t.tax} >= 0`),
    check("order_confirmations_total_nonneg", sql`${t.total} >= 0`),
    check(
      "order_confirmations_limit_positive",
      sql`${t.limitAmount} IS NULL OR ${t.limitAmount} > 0`,
    ),
  ],
);

export const orders = pgTable(
  "orders",
  {
    id: text("id").primaryKey(),
    number: integer("number")
      .notNull()
      .unique()
      .default(sql`nextval('orders_number_seq')`),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    restaurantId: text("restaurant_id")
      .notNull()
      .references(() => restaurants.id),
    confirmationId: text("confirmation_id")
      .notNull()
      .unique()
      .references(() => orderConfirmations.id),
    groupId: text("group_id").references(() => groupOrders.id, {
      onDelete: "set null",
    }),
    addressText: text("address_text"),
    lat: doublePrecision("lat"),
    lng: doublePrecision("lng"),
    subtotal: integer("subtotal").notNull(),
    deliveryCharge: integer("delivery_charge").notNull(),
    tax: integer("tax").notNull(),
    total: integer("total").notNull(),
    prepMinutes: integer("prep_minutes").notNull(),
    travelMinutes: integer("travel_minutes").notNull(),
    etaMinutes: integer("eta_minutes").notNull(),
    placedAt: timestamp("placed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }).notNull(),
    preparingAt: timestamp("preparing_at", { withTimezone: true }).notNull(),
    outForDeliveryAt: timestamp("out_for_delivery_at", {
      withTimezone: true,
    }).notNull(),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }).notNull(),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("orders_user_created_idx").on(t.userId, t.createdAt.desc()),
    check("orders_subtotal_nonneg", sql`${t.subtotal} >= 0`),
    check("orders_delivery_charge_nonneg", sql`${t.deliveryCharge} >= 0`),
    check("orders_tax_nonneg", sql`${t.tax} >= 0`),
    check("orders_total_nonneg", sql`${t.total} >= 0`),
    check("orders_prep_minutes_positive", sql`${t.prepMinutes} > 0`),
    check("orders_travel_minutes_nonneg", sql`${t.travelMinutes} >= 0`),
    check("orders_eta_minutes_positive", sql`${t.etaMinutes} > 0`),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: text("id").primaryKey(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    dishId: text("dish_id")
      .notNull()
      .references(() => dishes.id),
    dishName: text("dish_name").notNull(),
    unitPrice: integer("unit_price").notNull(),
    quantity: smallint("quantity").notNull(),
    memberId: text("member_id"),
    memberName: text("member_name"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("order_items_order_id_idx").on(t.orderId),
    check("order_items_unit_price_nonneg", sql`${t.unitPrice} >= 0`),
    check(
      "order_items_quantity_range",
      sql`${t.quantity} >= 1 AND ${t.quantity} <= 20`,
    ),
  ],
);

export const orderEvents = pgTable(
  "order_events",
  {
    id: bigint("id", { mode: "number" })
      .primaryKey()
      .generatedAlwaysAsIdentity(),
    orderId: text("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    status: text("status").notNull(),
    at: timestamp("at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [uniqueIndex("order_events_order_status_uidx").on(t.orderId, t.status)],
);

/* -------------------------------------------------------------------------- */
/* Operational tables (2)                                                     */
/* -------------------------------------------------------------------------- */

export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    count: integer("count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.key, t.windowStart] }),
    check("rate_limits_count_nonneg", sql`${t.count} >= 0`),
  ],
);

export const toolCalls = pgTable(
  "tool_calls",
  {
    id: bigint("id", { mode: "number" })
      .primaryKey()
      .generatedAlwaysAsIdentity(),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    tokenId: text("token_id"),
    tool: text("tool").notNull(),
    ok: boolean("ok").notNull(),
    errorCode: text("error_code"),
    durationMs: integer("duration_ms").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("tool_calls_created_at_idx").on(t.createdAt),
    index("tool_calls_tool_created_at_idx").on(t.tool, t.createdAt),
    check("tool_calls_duration_nonneg", sql`${t.durationMs} >= 0`),
  ],
);
