export const DIETS = ["veg", "jain", "eggetarian", "nonveg"] as const;
export type Diet = (typeof DIETS)[number];

export const VEG_TYPES = ["veg", "egg", "nonveg"] as const;
export type VegType = (typeof VEG_TYPES)[number];

export const ALLERGENS = [
  "dairy",
  "gluten",
  "soy",
  "peanut",
  "tree_nut",
  "egg",
  "shellfish",
] as const;
export type Allergen = (typeof ALLERGENS)[number];

export const ALLERGEN_SET: ReadonlySet<Allergen> = new Set(ALLERGENS);

export const CITIES = [
  "Bengaluru",
  "Mumbai",
  "Delhi",
  "Hyderabad",
  "Chennai",
  "Pune",
] as const;
export type City = (typeof CITIES)[number];

export const TOKEN_KINDS = ["eval", "user", "session"] as const;
export type TokenKind = (typeof TOKEN_KINDS)[number];

export const ORDER_STATUSES = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const LIFECYCLE_STATUSES = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
] as const;
export type LifecycleStatus = (typeof LIFECYCLE_STATUSES)[number];

export const ERROR_CODES = [
  "DISH_NOT_FOUND",
  "ALLERGEN_CONFLICT",
  "DIET_CONFLICT",
  "RESTAURANT_CLOSED",
  "CART_RESTAURANT_MISMATCH",
  "QUANTITY_INVALID",
  "CART_EMPTY",
  "OVER_LIMIT",
  "CONFIRMATION_REQUIRED",
  "CONFIRMATION_INVALID",
  "CONFIRMATION_EXPIRED",
  "CONFIRMATION_USED",
  "CART_CHANGED",
  "HIGH_VALUE_ACK_REQUIRED",
  "OVER_LIMIT_ACK_REQUIRED",
  "ORDER_NOT_FOUND",
  "CANCEL_NOT_ALLOWED",
  "RATE_LIMITED",
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export const MIN_QUANTITY = 1;
export const MAX_QUANTITY = 20;

export const DEFAULT_DELIVERY_FEE = 30;
export const DEFAULT_TAX_RATE = 0.05;
export const DEFAULT_TRAVEL_SPEED_KMH = 35;
export const DEFAULT_HANDOVER_MIN = 5;
export const DEFAULT_CONFIRMATION_TTL_MIN = 10;
export const DEFAULT_HIGH_VALUE_LIMIT = 2000;
export const DEFAULT_SIM_SPEED = 30;
export const DEFAULT_BUDGET = 500;
