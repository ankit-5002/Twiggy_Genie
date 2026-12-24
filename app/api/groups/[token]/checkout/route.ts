import { getDb } from "@/db/client";
import { handleRouteError, jsonError } from "@/lib/api-error";
import { isSameOrigin, requireSessionCaller } from "@/lib/caller";
import { checkoutGroupToCart } from "@/services/groups";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> },
): Promise<Response> {
  try {
    if (!isSameOrigin(request)) {
      return jsonError(403, "INVALID_ORIGIN", "Cross-origin requests are not allowed.");
    }
    const auth = await requireSessionCaller(request);
    if (auth.response) return auth.response;

    const { token } = await context.params;
    const out = await checkoutGroupToCart(getDb(), auth.caller.userId, token);
    return Response.json(out);
  } catch (err) {
    return handleRouteError(err);
  }
}
