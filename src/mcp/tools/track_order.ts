import { trackOrder } from "@/services/orders";
import { orderOutputSchema, trackOrderInputSchema } from "../schemas";
import { runMcpTool, type McpHandlerExtra } from "../tool-runner";
import type { z } from "zod";

export const trackOrderTool = {
  name: "track_order",
  title: "Track Order",
  description:
    "Return the current live status (PLACED, ACCEPTED, PREPARING, OUT_FOR_DELIVERY, DELIVERED, or CANCELLED), status history, ETA, minutes remaining, bill, and items for the customer's own order. Defaults to the latest order when order_id is omitted. Read-only.",
  inputSchema: trackOrderInputSchema,
  outputSchema: orderOutputSchema,
  annotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: false,
  },
  handler: (
    args: z.infer<typeof trackOrderInputSchema>,
    ctx?: McpHandlerExtra,
  ) =>
    runMcpTool({
      tool: "track_order",
      ctx,
      execute: async (caller, db) => {
        const res = await trackOrder(db, caller.userId, args.order_id);
        return res as unknown as Record<string, unknown>;
      },
    }),
};
