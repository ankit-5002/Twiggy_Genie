import { z } from "zod";
import { getDb } from "@/db/client";
import { handleRouteError, jsonError } from "@/lib/api-error";
import { isSameOrigin, requireSessionCaller } from "@/lib/caller";
import { setGroupLocked } from "@/services/groups";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({ locked: z.boolean() }).strict();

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
    const { locked } = bodySchema.parse(await request.json());
    const out = await setGroupLocked(getDb(), auth.caller.userId, token, locked);
    return Response.json(out);
  } catch (err) {
    return handleRouteError(err);
  }
}
