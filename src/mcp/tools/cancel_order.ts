import { cancelOrder } from "@/services/orders";
import { cancelOrderInputSchema, orderOutputSchema } from "../schemas";
import { runMcpTool, type McpHandlerExtra } from "../tool-runner";
import type { z } from "zod";

export const cancelOrderTool = {
  name: "cancel_order",
  title: "Cancel Order",
  description:
    "Cancel one of the customer's own orders. Succeeds only while the order is PLACED, ACCEPTED, or PREPARING; once OUT_FOR_DELIVERY, DELIVERED, or already CANCELLED it returns CANCEL_NOT_ALLOWED. Ask the customer to confirm before cancelling unless they explicitly requested cancelling that exact order.",
  inputSchema: cancelOrderInputSchema,
  outputSchema: orderOutputSchema,
  annotations: {
    readOnlyHint: false,
    destructiveHint: true,
    idempotentHint: false,
    openWorldHint: false,
  },
  handler: (
    args: z.infer<typeof cancelOrderInputSchema>,
    ctx?: McpHandlerExtra,
  ) =>
    runMcpTool({
      tool: "cancel_order",
      ctx,
      execute: async (caller, db) => {
        const res = await cancelOrder(db, caller.userId, args.order_id);
        return res as unknown as Record<string, unknown>;
      },
    }),
};
