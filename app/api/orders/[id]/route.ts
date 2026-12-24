import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { handleRouteError } from "@/lib/api-error";
import { requireSessionCaller } from "@/lib/caller";
import { trackOrder } from "@/services/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  try {
    const auth = await requireSessionCaller(request);
    if (auth.response) return auth.response;

    const { id } = await context.params;
    const order = await trackOrder(getDb(), auth.caller.userId, id);
    return NextResponse.json(order);
  } catch (err) {
    return handleRouteError(err);
  }
}
