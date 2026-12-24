import { viewCart } from "@/services/cart";
import { cartOutputSchema, viewCartInputSchema } from "../schemas";
import { runMcpTool, type McpHandlerExtra } from "../tool-runner";
import type { z } from "zod";

export const viewCartTool = {
  name: "view_cart",
  title: "View Cart",
  description:
    "Read the customer's current cart, line items, estimated bill (subtotal + ₹30 delivery charge + 5% food GST), ETA, avoided allergens, and warnings. Read-only. Never modifies the cart or issues a confirmation_id.",
  inputSchema: viewCartInputSchema,
  outputSchema: cartOutputSchema,
  annotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  handler: (
    _args: z.infer<typeof viewCartInputSchema>,
    ctx?: McpHandlerExtra,
  ) =>
    runMcpTool({
      tool: "view_cart",
      ctx,
      execute: async (caller, db) => {
        const res = await viewCart(db, caller.userId);
        return res as unknown as Record<string, unknown>;
      },
    }),
};
