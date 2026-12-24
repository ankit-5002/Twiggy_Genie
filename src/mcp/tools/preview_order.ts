import { previewOrder } from "@/services/orders";
import { previewOrderInputSchema, previewOrderOutputSchema } from "../schemas";
import { runMcpTool, type McpHandlerExtra } from "../tool-runner";
import type { z } from "zod";

export const previewOrderTool = {
  name: "preview_order",
  title: "Preview Order",
  description:
    "Re-validate the entire cart (non-empty, restaurant open, every dish safe), compute the final payable bill (subtotal + delivery charge + 5% food GST) and ETA, and return a single-use confirmation_id valid for 10 minutes. This is the ONLY way to obtain a confirmation_id for place_order. Always show the full bill, ETA, and delivery address to the customer and wait for their explicit yes before calling place_order. Any cart change invalidates the confirmation_id.",
  inputSchema: previewOrderInputSchema,
  outputSchema: previewOrderOutputSchema,
  annotations: {
    readOnlyHint: false,
    destructiveHint: false,
    idempotentHint: false,
    openWorldHint: false,
  },
  handler: (
    args: z.infer<typeof previewOrderInputSchema>,
    ctx?: McpHandlerExtra,
  ) =>
    runMcpTool({
      tool: "preview_order",
      ctx,
      execute: async (caller, db) => {
        const res = await previewOrder(db, caller.userId, {
          maxTotal: args.max_total,
          avoidAllergens: args.avoid_allergens,
        });
        return res as unknown as Record<string, unknown>;
      },
    }),
};
