import { z } from "zod";
import { getDb } from "@/db/client";
import { handleRouteError, jsonError } from "@/lib/api-error";
import { isSameOrigin } from "@/lib/caller";
import { resolveGroupViewer } from "@/lib/group-cookie";
import { setGroupItemQuantity } from "@/services/groups";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const itemSchema = z
  .object({
    dish_id: z.string().trim().min(1),
    quantity: z.number().int().min(0).max(20),
    mode: z.enum(["add", "set"]).default("add"),
  })
  .strict();

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> },
): Promise<Response> {
  try {
    if (!isSameOrigin(request)) {
      return jsonError(403, "INVALID_ORIGIN", "Cross-origin requests are not allowed.");
    }
    const { token } = await context.params;
    const raw = await request.json();
    const parsed = itemSchema.parse(raw);
    const viewer = await resolveGroupViewer(request, token);

    const out = await setGroupItemQuantity(getDb(), token, viewer, {
      dishId: parsed.dish_id,
      quantity: parsed.quantity,
      mode: parsed.mode,
    });
    return Response.json(out);
  } catch (err) {
    return handleRouteError(err);
  }
}
