import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";
import { handleRouteError, jsonError } from "@/lib/api-error";
import { isSameOrigin, requireSessionCaller } from "@/lib/caller";
import { createToken, listTokens, revokeToken } from "@/services/tokens";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createTokenBodySchema = z
  .object({
    label: z.string().trim().min(1).max(60).optional(),
  })
  .strict();

export async function GET(request: Request): Promise<NextResponse> {
  try {
    const auth = await requireSessionCaller(request);
    if (auth.response) return auth.response;

    const tokens = await listTokens(getDb(), auth.caller.userId);
    return NextResponse.json({
      tokens: tokens.map((t) => ({
        id: t.id,
        kind: t.kind,
        label: t.label,
        created_at: t.createdAt.toISOString(),
        expires_at: t.expiresAt.toISOString(),
        last_used_at: t.lastUsedAt?.toISOString() ?? null,
      })),
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  try {
    if (!isSameOrigin(request)) {
      return jsonError(403, "INVALID_ORIGIN", "Cross-origin requests are not allowed.");
    }

    const auth = await requireSessionCaller(request);
    if (auth.response) return auth.response;

    let rawBody: unknown = {};
    const text = await request.text();
    if (text.trim().length > 0) {
      try {
        rawBody = JSON.parse(text);
      } catch {
        return jsonError(
          400,
          "VALIDATION_ERROR",
          "Request body must be valid JSON.",
        );
      }
    }

    const parsed = createTokenBodySchema.parse(rawBody);
    const created = await createToken(getDb(), auth.caller.userId, {
      kind: "user",
      label: parsed.label ?? "Personal MCP token",
    });

    return NextResponse.json(
      {
        id: created.id,
        token: created.token,
        kind: created.kind,
        label: created.label,
        created_at: created.createdAt.toISOString(),
        expires_at: created.expiresAt.toISOString(),
      },
      { status: 201 },
    );
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function DELETE(request: Request): Promise<NextResponse> {
  try {
    if (!isSameOrigin(request)) {
      return jsonError(403, "INVALID_ORIGIN", "Cross-origin requests are not allowed.");
    }

    const auth = await requireSessionCaller(request);
    if (auth.response) return auth.response;

    const id = new URL(request.url).searchParams.get("id")?.trim();
    if (!id) {
      return jsonError(400, "VALIDATION_ERROR", "Provide a token id to revoke.");
    }

    const revoked = await revokeToken(getDb(), auth.caller.userId, id);
    if (!revoked) {
      return jsonError(404, "NOT_FOUND", "Token not found.");
    }
    return NextResponse.json({ revoked: true, id });
  } catch (err) {
    return handleRouteError(err);
  }
}
