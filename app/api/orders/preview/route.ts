import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { handleRouteError, jsonError } from "@/lib/api-error";
import { isSameOrigin, requireSessionCaller } from "@/lib/caller";
import { previewOrderInputSchema } from "@/lib/commerce-schemas";
import { previewOrder } from "@/services/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<NextResponse> {
  try {
    if (!isSameOrigin(request)) {
      return jsonError(403, "INVALID_ORIGIN", "Cross-origin requests are not allowed.");
    }
    const auth = await requireSessionCaller(request);
    if (auth.response) return auth.response;

    let rawBody: unknown = {};
    const text = await request.text();
    if (text.trim().length > 0) {
      try {
        rawBody = JSON.parse(text);
      } catch {
        return jsonError(400, "VALIDATION_ERROR", "Request body must be valid JSON.");
      }
    }

    const parsed = previewOrderInputSchema.parse(rawBody);
    const preview = await previewOrder(getDb(), auth.caller.userId, {
      maxTotal: parsed.max_total,
      avoidAllergens: parsed.avoid_allergens,
    });

    return NextResponse.json(preview);
  } catch (err) {
    return handleRouteError(err);
  }
}
