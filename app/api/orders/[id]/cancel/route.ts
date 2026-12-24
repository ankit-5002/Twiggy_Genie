import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { handleRouteError, jsonError } from "@/lib/api-error";
import { isSameOrigin, requireSessionCaller } from "@/lib/caller";
import { cancelOrder } from "@/services/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  try {
    if (!isSameOrigin(request)) {
      return jsonError(403, "INVALID_ORIGIN", "Cross-origin requests are not allowed.");
    }
    const auth = await requireSessionCaller(request);
    if (auth.response) return auth.response;

    const { id } = await context.params;
    const order = await cancelOrder(getDb(), auth.caller.userId, id);
    return NextResponse.json(order);
  } catch (err) {
    return handleRouteError(err);
  }
}
