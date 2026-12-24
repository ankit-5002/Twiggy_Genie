import { getDb } from "@/db/client";
import { handleRouteError } from "@/lib/api-error";
import { resolveGroupViewer } from "@/lib/group-cookie";
import { getGroupView } from "@/services/groups";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ token: string }> },
): Promise<Response> {
  try {
    const { token } = await context.params;
    const viewer = await resolveGroupViewer(request, token);
    const view = await getGroupView(getDb(), token, viewer);
    return Response.json(view);
  } catch (err) {
    return handleRouteError(err);
  }
}
