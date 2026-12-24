import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { handleRouteError, jsonError } from "@/lib/api-error";
import { isSameOrigin } from "@/lib/caller";
import { getConfig } from "@/lib/config";
import { guestCookieName } from "@/lib/group-cookie";
import { GROUP_TTL_MS, joinGroupAsGuest } from "@/services/groups";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const joinSchema = z
  .object({
    display_name: z.string().trim().min(1).max(40),
    diet: z.enum(["veg", "jain", "eggetarian", "nonveg"]),
    allergens: z.array(z.string()).default([]),
  })
  .strict();

export async function POST(
  request: Request,
  context: { params: Promise<{ token: string }> },
): Promise<Response> {
  try {
    if (!isSameOrigin(request)) {
      return jsonError(403, "INVALID_ORIGIN", "Cross-origin requests are not allowed.");
    }
    const { token } = await context.params;
    const raw = await request.json();
    const parsed = joinSchema.parse(raw);

    const res = await joinGroupAsGuest(getDb(), token, {
      displayName: parsed.display_name,
      diet: parsed.diet,
      allergens: parsed.allergens,
    });

    const response = NextResponse.json({ member_id: res.member_id }, { status: 201 });
    response.cookies.set(guestCookieName(token), res.guest_secret, {
      httpOnly: true,
      sameSite: "lax",
      secure: getConfig().APP_URL.startsWith("https://"),
      path: "/",
      maxAge: Math.floor(GROUP_TTL_MS / 1000),
    });
    return response;
  } catch (err) {
    return handleRouteError(err);
  }
}
