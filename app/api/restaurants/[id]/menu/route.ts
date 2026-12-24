import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { handleRouteError } from "@/lib/api-error";
import { requireSessionCaller } from "@/lib/caller";
import { getMenuInputSchema } from "@/lib/commerce-schemas";
import { getMenu } from "@/services/catalogue";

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
    const params = new URL(request.url).searchParams;
    const avoidRaw = params.get("avoid_allergens");

    const parsed = getMenuInputSchema.parse({
      restaurant_id: id,
      only_eligible: params.get("only_eligible") === "true" ? true : undefined,
      avoid_allergens: avoidRaw
        ? avoidRaw.split(",").map((s) => s.trim()).filter(Boolean)
        : undefined,
    });

    const menu = await getMenu(getDb(), auth.caller.userId, parsed.restaurant_id, {
      onlyEligible: parsed.only_eligible,
      avoidAllergens: parsed.avoid_allergens,
    });

    return NextResponse.json(menu);
  } catch (err) {
    return handleRouteError(err);
  }
}
