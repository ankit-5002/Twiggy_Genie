import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { handleRouteError, jsonError } from "@/lib/api-error";
import { isSameOrigin, requireSessionCaller } from "@/lib/caller";
import { placeOrderInputSchema } from "@/lib/commerce-schemas";
import { listOrders, placeOrder } from "@/services/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const auth = await requireSessionCaller(request);
    if (auth.response) return auth.response;

    const orders = await listOrders(getDb(), auth.caller.userId);
    return NextResponse.json({ orders });
  } catch (err) {
    return handleRouteError(err);
  }
}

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

    const parsed = placeOrderInputSchema.parse(rawBody);
    const order = await placeOrder(getDb(), auth.caller.userId, {
      confirmationId: parsed.confirmation_id,
      acknowledgementId: parsed.acknowledgement_id,
    });

    return NextResponse.json(order, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}
