import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { handleRouteError, jsonError } from "@/lib/api-error";
import { isSameOrigin, requireSessionCaller } from "@/lib/caller";
import { ensureProfile, saveProfile } from "@/services/profile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const profilePatchSchema = z
  .object({
    address_text: z.string().max(240).nullable().optional(),
    city: z.string().min(1),
    lat: z.number().finite().min(-90).max(90).nullable().optional(),
    lng: z.number().finite().min(-180).max(180).nullable().optional(),
    diet: z.string().min(1),
    allergens: z.array(z.string()).default([]),
    budget_default: z.number().int().positive().nullable().optional(),
  })
  .strict();

function serializeProfile(p: Awaited<ReturnType<typeof ensureProfile>>) {
  return {
    user_id: p.userId,
    address_text: p.addressText,
    city: p.city,
    lat: p.lat,
    lng: p.lng,
    diet: p.diet,
    allergens: p.allergens,
    avoid_terms: p.avoidTerms,
    budget_default: p.budgetDefault,
    onboarded_at: p.onboardedAt?.toISOString() ?? null,
    updated_at: p.updatedAt.toISOString(),
  };
}

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const auth = await requireSessionCaller(request);
    if (auth.response) return auth.response;

    const profile = await ensureProfile(getDb(), auth.caller.userId);
    return NextResponse.json({ profile: serializeProfile(profile) });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PATCH(request: Request): Promise<NextResponse> {
  try {
    if (!isSameOrigin(request)) {
      return jsonError(403, "INVALID_ORIGIN", "Cross-origin requests are not allowed.");
    }

    const auth = await requireSessionCaller(request);
    if (auth.response) return auth.response;

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return jsonError(
        400,
        "VALIDATION_ERROR",
        "Request body must be valid JSON.",
      );
    }

    const parsed = profilePatchSchema.parse(rawBody);
    const saved = await saveProfile(getDb(), auth.caller.userId, {
      addressText: parsed.address_text,
      city: parsed.city,
      lat: parsed.lat,
      lng: parsed.lng,
      diet: parsed.diet,
      allergens: parsed.allergens,
      budgetDefault: parsed.budget_default,
    });

    return NextResponse.json({ profile: serializeProfile(saved) });
  } catch (err) {
    return handleRouteError(err);
  }
}
