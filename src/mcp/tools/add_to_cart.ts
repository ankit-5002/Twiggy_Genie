import { addToCart } from "@/services/cart";
import { addToCartInputSchema, cartOutputSchema } from "../schemas";
import { runMcpTool, type McpHandlerExtra } from "../tool-runner";
import type { z } from "zod";

export const addToCartTool = {
  name: "add_to_cart",
  title: "Add Dish to Cart",
  description:
    "Add a dish by dish_id and quantity (1 to 20) to the customer's cart. Allergen, diet, custom avoid_allergens, and closed-restaurant rules are enforced strictly in code and cannot be bypassed. A cart holds one restaurant at a time; adding from another restaurant returns CART_RESTAURANT_MISMATCH unless replace_cart is true (ask the customer first). Use update_cart instead of add_to_cart when changing an existing item's exact quantity.",
  inputSchema: addToCartInputSchema,
  outputSchema: cartOutputSchema,
  annotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: false,
  },
  handler: (
    args: z.infer<typeof addToCartInputSchema>,
    ctx?: McpHandlerExtra,
  ) =>
    runMcpTool({
      tool: "add_to_cart",
      ctx,
      execute: async (caller, db) => {
        const res = await addToCart(db, caller.userId, {
          dishId: args.dish_id,
          quantity: args.quantity,
          avoidAllergens: args.avoid_allergens,
          maxTotal: args.max_total,
          replaceCart: args.replace_cart,
        });
        return res as unknown as Record<string, unknown>;
      },
    }),
};
