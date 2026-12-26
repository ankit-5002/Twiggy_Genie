import { z } from "zod";
import { getAuth } from "@/lib/auth";
import { getDb } from "@/db/client";
import { handleRouteError, jsonError } from "@/lib/api-error";
import { isSameOrigin, requireSessionCaller } from "@/lib/caller";
import { createGroupOrder, createGroupOrderFromCart } from "@/services/groups";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.union([
  z.object({ restaurant_id: z.string().trim().min(1) }).strict(),
  z.object({ copy_from_cart: z.literal(true) }).strict(),
]);

export async function POST(request: Request): Promise<Response> {
  try {
    if (!isSameOrigin(request)) {
      return jsonError(403, "INVALID_ORIGIN", "Cross-origin requests are not allowed.");
    }
    const auth = await requireSessionCaller(request);
    if (auth.response) return auth.response;

    const session = await getAuth().api.getSession({ headers: request.headers });
    const hostName = session?.user?.name ?? "Host";

    const raw = await request.json();
    const parsed = bodySchema.parse(raw);

    const created =
      "copy_from_cart" in parsed
        ? await createGroupOrderFromCart(getDb(), auth.caller.userId, hostName)
        : await createGroupOrder(
            getDb(),
            auth.caller.userId,
            hostName,
            parsed.restaurant_id,
          );
    return Response.json(created, { status: 201 });
  } catch (err) {
    return handleRouteError(err);
  }
}
