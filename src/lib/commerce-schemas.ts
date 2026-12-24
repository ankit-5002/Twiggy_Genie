import { z } from "zod";

export const searchRestaurantsInputSchema = z
  .object({
    city: z.string().trim().min(1).optional().describe("City name; omit to use customer's saved city."),
    cuisine: z.string().trim().min(1).optional().describe("Cuisine filter; omit if not requested."),
    query: z.string().trim().min(1).optional().describe("Dish or restaurant keyword; omit if browsing broadly."),
    max_price: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("Positive whole-rupee cap per dish. Omit if no cap (never pass 0)."),
    min_rating: z.number().min(0).max(5).optional().describe("Minimum rating 0-5; omit if unspecified."),
    max_eta_minutes: z
      .number()
      .int()
      .positive()
      .optional()
      .describe("Positive maximum ETA in minutes. Omit if no time limit (never pass 0)."),
    min_spice: z.number().int().min(0).max(5).optional().describe("Minimum spice level 0-5; omit if unspecified."),
    max_spice: z.number().int().min(0).max(5).optional().describe("Maximum spice level 0-5; omit if unspecified."),
    avoid_allergens: z.array(z.string()).optional().describe("Extra allergens or avoid-terms mentioned in this message."),
    include_closed: z.boolean().optional().describe("Default false. Set true only when asked about closed restaurants."),
    limit: z.number().int().min(1).max(10).optional().describe("Max restaurants to return (1-10)."),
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
