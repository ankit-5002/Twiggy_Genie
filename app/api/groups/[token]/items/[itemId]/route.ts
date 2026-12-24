import { getDb } from "@/db/client";
import { handleRouteError, jsonError } from "@/lib/api-error";
import { isSameOrigin } from "@/lib/caller";
import { resolveGroupViewer } from "@/lib/group-cookie";
import { removeGroupItem } from "@/services/groups";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ token: string; itemId: string }> },
): Promise<Response> {
  try {
    if (!isSameOrigin(request)) {
      return jsonError(403, "INVALID_ORIGIN", "Cross-origin requests are not allowed.");
    }
    const { token, itemId } = await context.params;
    const viewer = await resolveGroupViewer(request, token);
    const out = await removeGroupItem(getDb(), token, viewer, itemId);
    return Response.json(out);
  } catch (err) {
    return handleRouteError(err);
  }
}
