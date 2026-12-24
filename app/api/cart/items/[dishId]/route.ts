import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { handleRouteError, jsonError } from "@/lib/api-error";
import { isSameOrigin, requireSessionCaller } from "@/lib/caller";
import { updateCartInputSchema } from "@/lib/commerce-schemas";
import { updateCart } from "@/services/cart";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ dishId: string }> },
): Promise<NextResponse> {
  try {
    if (!isSameOrigin(request)) {
      return jsonError(403, "INVALID_ORIGIN", "Cross-origin requests are not allowed.");
    }
    const auth = await requireSessionCaller(request);
    if (auth.response) return auth.response;

    const { dishId } = await context.params;
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return jsonError(400, "VALIDATION_ERROR", "Request body must be valid JSON.");
    }

    if (typeof rawBody !== "object" || rawBody === null || Array.isArray(rawBody)) {
      return jsonError(400, "VALIDATION_ERROR", "Request body must be a JSON object.");
    }

    const parsed = updateCartInputSchema.parse({
      ...(rawBody as Record<string, unknown>),
      dish_id: dishId,
    });

    const cart = await updateCart(getDb(), auth.caller.userId, {
      dishId: parsed.dish_id,
      quantity: parsed.quantity,
      avoidAllergens: parsed.avoid_allergens,
      maxTotal: parsed.max_total,
    });
    return NextResponse.json(cart);
  } catch (err) {
    return handleRouteError(err);
  }
}
