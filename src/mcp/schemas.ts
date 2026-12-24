import { z } from "zod";
export {
  addToCartInputSchema,
  cancelOrderInputSchema,
  getMenuInputSchema,
  placeOrderInputSchema,
  previewOrderInputSchema,
  searchRestaurantsInputSchema,
  trackOrderInputSchema,
  updateCartInputSchema,
} from "@/lib/commerce-schemas";

export const viewCartInputSchema = z.object({}).strict();

const sanitizedTextSchema = z.object({
  text: z.string(),
  untrusted: z.literal(true),
  flagged: z.boolean(),
});

const billSchema = z.object({
  subtotal: z.number().int(),
  deliveryCharge: z.number().int(),
  tax: z.number().int(),
  total: z.number().int(),
  limitAmount: z.number().int().nullable(),
  requiresHighValueAck: z.boolean(),
  requiresOverLimitAck: z.boolean(),
  overBy: z.number().int(),
});

export const searchRestaurantsOutputSchema = z.object({
  city: z.string(),
  restaurants: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      city: z.string(),
      cuisine: z.string(),
      rating: z.number(),
      price_band: z.number(),
      open_hours: z.string(),
      is_open: z.boolean(),
      distance_km: z.number(),
      eta_minutes: z.number(),
      description: sanitizedTextSchema,
      matching_dishes: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          base_name: z.string(),
          variant: z.string().nullable(),
          category: z.string(),
          veg_type: z.enum(["veg", "egg", "nonveg"]),
          jain_friendly: z.boolean(),
          spice_level: z.number(),
          allergens: z.array(z.string()),
          price: z.number(),
          prep_minutes: z.number(),
          eta_minutes: z.number(),
          rating: z.number(),
        }),
      ),
    }),
  ),
  hidden: z.object({
    by_allergen: z.number(),
    by_diet: z.number(),
    by_price: z.number(),
    by_eta: z.number(),
  }),
});

export const getMenuOutputSchema = z.object({
  restaurant: z.object({
    id: z.string(),
    name: z.string(),
    city: z.string(),
    cuisine: z.string(),
    rating: z.number(),
    price_band: z.number(),
    open_hours: z.string(),
    is_open: z.boolean(),
    distance_km: z.number(),
    description: sanitizedTextSchema,
  }),
  dishes: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      base_name: z.string(),
      variant: z.string().nullable(),
      category: z.string(),
      veg_type: z.enum(["veg", "egg", "nonveg"]),
      jain_friendly: z.boolean(),
      spice_level: z.number(),
      allergens: z.array(z.string()),
      price: z.number(),
      prep_minutes: z.number(),
      eta_minutes: z.number(),
      rating: z.number(),
      eligible: z.boolean(),
      blocked_reasons: z.array(z.string()),
    }),
  ),
  hidden_count: z.number(),
});

export const cartOutputSchema = z.object({
  cart_id: z.string().nullable(),
  version: z.number(),
  restaurant: z
    .object({
      id: z.string(),
      name: z.string(),
      city: z.string(),
      is_open: z.boolean(),
    })
    .nullable(),
  lines: z.array(
    z.object({
      id: z.string(),
      dish_id: z.string(),
      name: z.string(),
      variant: z.string().nullable(),
      veg_type: z.enum(["veg", "egg", "nonveg"]),
      unit_price: z.number(),
      quantity: z.number(),
      line_total: z.number(),
      prep_minutes: z.number(),
      member_id: z.string().nullable(),
      eligible: z.boolean(),
      blocked_reasons: z.array(z.string()),
    }),
  ),
  bill: billSchema,
  eta_minutes: z.number(),
  avoid_allergens: z.array(z.string()),
  warnings: z.array(z.string()),
});

export const previewOrderOutputSchema = z.object({
  confirmation_id: z.string(),
  expires_at: z.string(),
  bill: billSchema,
  lines: z.array(
    z.object({
      dish_id: z.string(),
      dish_name: z.string(),
      unit_price: z.number(),
      quantity: z.number(),
      member_id: z.string().nullable(),
      member_name: z.string().nullable(),
    }),
  ),
  restaurant: z.object({
    id: z.string(),
    name: z.string(),
  }),
  eta_minutes: z.number(),
  delivery_address: z.string(),
  warnings: z.array(z.string()),
  requires_high_value_ack: z.boolean(),
  requires_over_limit_ack: z.boolean(),
});

export const orderOutputSchema = z.object({
  id: z.string(),
  number: z.number(),
  display_number: z.string(),
  restaurant_id: z.string(),
  restaurant_name: z.string(),
  status: z.enum([
    "PLACED",
    "ACCEPTED",
    "PREPARING",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
    "CANCELLED",
  ]),
  can_cancel: z.boolean(),
  eta_minutes: z.number(),
  minutes_remaining: z.number(),
  bill: z.object({
    subtotal: z.number(),
    delivery_charge: z.number(),
    tax: z.number(),
    total: z.number(),
  }),
  address_text: z.string().nullable(),
  items: z.array(
    z.object({
      dish_id: z.string(),
      dish_name: z.string(),
      unit_price: z.number(),
      quantity: z.number(),
      member_name: z.string().nullable(),
    }),
  ),
  history: z.array(
    z.object({
      id: z.number().optional(),
      status: z.enum([
        "PLACED",
        "ACCEPTED",
        "PREPARING",
        "OUT_FOR_DELIVERY",
        "DELIVERED",
        "CANCELLED",
      ]),
      at: z.string(),
    }),
  ),
  placed_at: z.string(),
  cancelled_at: z.string().nullable(),
});
