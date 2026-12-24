import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { handleRouteError, jsonError } from "@/lib/api-error";
import { getClientIp } from "@/lib/caller";
import { getConfig } from "@/lib/config";
import { issueEvalToken } from "@/services/eval-token";
import { checkRateLimit, hashClientIp } from "@/services/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const evalTokenBodySchema = z
  .object({
    diet: z.string().min(1),
    allergens: z.array(z.string()).default([]),
    city: z.string().min(1),
    budget: z.number().int().positive().optional(),
  })
  .strict();

export async function POST(request: Request): Promise<NextResponse> {
  try {
    const cfg = getConfig();
    const db = getDb();

    const ipSalt = cfg.IP_HASH_SALT ?? cfg.BETTER_AUTH_SECRET;
    const ipHash = hashClientIp(getClientIp(request), ipSalt);
    const limit = await checkRateLimit(db, {
      key: `eval:${ipHash}`,
      limit: cfg.EVAL_TOKEN_RATE_LIMIT,
      windowSeconds: 3600,
    });

    if (!limit.allowed) {
      return jsonError(
        429,
        "RATE_LIMITED",
        "Too many token requests. Please wait before trying again.",
        { retry_after_seconds: limit.retryAfterSeconds },
        { "Retry-After": String(limit.retryAfterSeconds) },
      );
    }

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

    const parsed = evalTokenBodySchema.parse(rawBody);
    const result = await issueEvalToken(db, parsed);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return handleRouteError(err);
  }
}
