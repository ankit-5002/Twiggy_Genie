import { updateCart } from "@/services/cart";
import { cartOutputSchema, updateCartInputSchema } from "../schemas";
import { runMcpTool, type McpHandlerExtra } from "../tool-runner";
import type { z } from "zod";

export const updateCartTool = {
  name: "update_cart",
  title: "Update Cart Quantity",
  description:
    "Set the exact quantity (0 to 20) for a dish_id already in the cart. Quantity 0 removes the item. Always use this tool for 'make it two', swaps, or corrections so quantities are set cleanly rather than stacked. Same allergen, diet, and closed-restaurant checks apply as add_to_cart.",
  inputSchema: updateCartInputSchema,
  outputSchema: cartOutputSchema,
  annotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  handler: (
    args: z.infer<typeof updateCartInputSchema>,
    ctx?: McpHandlerExtra,
  ) =>
    runMcpTool({
      tool: "update_cart",
      ctx,
      execute: async (caller, db) => {
        const res = await updateCart(db, caller.userId, {
          dishId: args.dish_id,
          quantity: args.quantity,
          avoidAllergens: args.avoid_allergens,
          maxTotal: args.max_total,
        });
        return res as unknown as Record<string, unknown>;
      },
    }),
};
