import { z } from "zod";

export const searchRestaurantsInputSchema = z
  .object({
    city: z.string().trim().min(1).optional(),
    cuisine: z.string().trim().min(1).optional(),
    query: z.string().trim().min(1).optional(),
    max_price: z.number().int().positive().optional(),
    min_rating: z.number().min(0).max(5).optional(),
    max_eta_minutes: z.number().int().positive().optional(),
    min_spice: z.number().int().min(0).max(5).optional(),
    max_spice: z.number().int().min(0).max(5).optional(),
    avoid_allergens: z.array(z.string()).optional(),
    include_closed: z.boolean().optional(),
    limit: z.number().int().min(1).max(10).optional(),
  })
  .strict();

export const getMenuInputSchema = z
  .object({
    restaurant_id: z.string().trim().min(1),
    only_eligible: z.boolean().optional(),
    avoid_allergens: z.array(z.string()).optional(),
  })
  .strict();

export const addToCartInputSchema = z
  .object({
    dish_id: z.string().trim().min(1),
    quantity: z.number().int().min(1).max(20).optional().default(1),
    avoid_allergens: z.array(z.string()).optional(),
    max_total: z.number().int().positive().optional(),
    replace_cart: z.boolean().optional(),
  })
  .strict();

export const updateCartInputSchema = z
  .object({
    dish_id: z.string().trim().min(1),
    quantity: z.number().int().min(0).max(20),
    avoid_allergens: z.array(z.string()).optional(),
    max_total: z.number().int().positive().optional(),
  })
  .strict();

export const previewOrderInputSchema = z
  .object({
    max_total: z.number().int().positive().optional(),
    avoid_allergens: z.array(z.string()).optional(),
  })
  .strict();

export const placeOrderInputSchema = z
  .object({
    confirmation_id: z.string().trim().min(1),
    acknowledgement_id: z.string().trim().min(1).optional(),
  })
  .strict();

export const trackOrderInputSchema = z
  .object({
    order_id: z.string().trim().min(1).optional(),
  })
  .strict();

export const cancelOrderInputSchema = z
  .object({
    order_id: z.string().trim().min(1),
  })
  .strict();
