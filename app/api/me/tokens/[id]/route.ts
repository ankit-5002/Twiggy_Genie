import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { handleRouteError, jsonError } from "@/lib/api-error";
import { isSameOrigin, requireSessionCaller } from "@/lib/caller";
import { revokeToken } from "@/services/tokens";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(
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
    const revoked = await revokeToken(getDb(), auth.caller.userId, id);
    if (!revoked) {
      return jsonError(404, "NOT_FOUND", "Token not found.");
    }

    return NextResponse.json({ revoked: true, id });
  } catch (err) {
    return handleRouteError(err);
  }
}
