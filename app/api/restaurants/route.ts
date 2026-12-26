import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { handleRouteError } from "@/lib/api-error";
import { requireSessionCaller } from "@/lib/caller";
import { searchRestaurantsInputSchema } from "@/lib/commerce-schemas";
import { searchRestaurants } from "@/services/catalogue";

const WEB_MAX_RESTAURANTS = 50;
const webSearchRestaurantsInputSchema = searchRestaurantsInputSchema.extend({
  limit: z.number().int().min(1).max(WEB_MAX_RESTAURANTS).optional(),
});

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parseOptionalInt(val: string | null): number | undefined {
  if (val === null || val.trim() === "") return undefined;
  const n = Number(val);
  return Number.isFinite(n) ? n : NaN;
}

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const auth = await requireSessionCaller(request);
    if (auth.response) return auth.response;

    const params = new URL(request.url).searchParams;
    const avoidRaw = params.get("avoid_allergens");
    const parsed = webSearchRestaurantsInputSchema.parse({
      city: params.get("city") ?? undefined,
      cuisine: params.get("cuisine") ?? undefined,
      query: params.get("query") ?? params.get("q") ?? undefined,
      max_price: parseOptionalInt(params.get("max_price")),
      min_rating: parseOptionalInt(params.get("min_rating")),
      max_eta_minutes: parseOptionalInt(
        params.get("max_eta_minutes") ?? params.get("maxEta"),
      ),
      min_spice: parseOptionalInt(params.get("min_spice")),
      max_spice: parseOptionalInt(params.get("max_spice")),
      avoid_allergens: avoidRaw
        ? avoidRaw.split(",").map((s) => s.trim()).filter(Boolean)
        : undefined,
      include_closed: params.get("include_closed") === "true" ? true : undefined,
      limit: parseOptionalInt(params.get("limit")),
    });

    const result = await searchRestaurants(getDb(), auth.caller.userId, {
      city: parsed.city,
      cuisine: parsed.cuisine,
      query: parsed.query,
      maxPrice: parsed.max_price,
      minRating: parsed.min_rating,
      maxEtaMinutes: parsed.max_eta_minutes,
      minSpice: parsed.min_spice,
      maxSpice: parsed.max_spice,
      avoidAllergens: parsed.avoid_allergens,
      includeClosed: parsed.include_closed,
      limit: parsed.limit,
      maxLimit: WEB_MAX_RESTAURANTS,
    });

    return NextResponse.json(result);
  } catch (err) {
    return handleRouteError(err);
  }
}
