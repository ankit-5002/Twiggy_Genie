import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { handleRouteError, jsonError } from "@/lib/api-error";
import { isSameOrigin, requireSessionCaller } from "@/lib/caller";
import { addToCartInputSchema } from "@/lib/commerce-schemas";
import { addToCart } from "@/services/cart";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    if (!isSameOrigin(request)) {
      return jsonError(403, "INVALID_ORIGIN", "Cross-origin requests are not allowed.");
    }
    const auth = await requireSessionCaller(request);
    if (auth.response) return auth.response;

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return jsonError(400, "VALIDATION_ERROR", "Request body must be valid JSON.");
    }

    const parsed = addToCartInputSchema.parse(rawBody);
    const cart = await addToCart(getDb(), auth.caller.userId, {
      dishId: parsed.dish_id,
      quantity: parsed.quantity,
      avoidAllergens: parsed.avoid_allergens,
      maxTotal: parsed.max_total,
      replaceCart: parsed.replace_cart,
    });
    return NextResponse.json(cart);
  } catch (err) {
    return handleRouteError(err);
  }
}
