import { z } from "zod";
import { getDb } from "@/db/client";
import { handleRouteError, jsonError } from "@/lib/api-error";
import { isSameOrigin } from "@/lib/caller";
import { resolveGroupViewer } from "@/lib/group-cookie";
import { updateGroupMemberPreferences } from "@/services/groups";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z
  .object({
    diet: z.enum(["veg", "jain", "eggetarian", "nonveg"]),
    allergens: z.array(z.string().trim().min(1)).max(20).default([]),
  })
  .strict();

export async function PATCH(
  request: Request,
  context: { params: Promise<{ token: string }> },
): Promise<Response> {
  try {
    if (!isSameOrigin(request)) {
      return jsonError(
        403,
        "INVALID_ORIGIN",
        "Cross-origin requests are not allowed.",
      );
    }
    const { token } = await context.params;
    const parsed = bodySchema.parse(await request.json());
    const viewer = await resolveGroupViewer(request, token);

    const out = await updateGroupMemberPreferences(getDb(), token, viewer, {
      diet: parsed.diet,
      allergens: parsed.allergens,
    });
    return Response.json(out);
  } catch (err) {
    return handleRouteError(err);
  }
}
