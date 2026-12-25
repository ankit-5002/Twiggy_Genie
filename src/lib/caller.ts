import { NextResponse } from "next/server";
import { getDb } from "@/db/client";
import { jsonError } from "@/lib/api-error";
import { getAuth } from "@/lib/auth";
import { getConfig } from "@/lib/config";
import { verifyToken } from "@/services/tokens";

export interface SessionCaller {
  userId: string;
  userName?: string;
  authType: "session";
}

export interface BearerCaller {
  userId: string;
  tokenId: string;
  authType: "bearer";
}

export async function getCallerFromSession(
  request: Request,
): Promise<SessionCaller | null> {
  const session = await getAuth().api.getSession({ headers: request.headers });
  const userId = session?.user?.id;
  if (!userId) {
    return null;
  }
  return {
    userId,
    userName: session?.user?.name,
    authType: "session",
  };
}

export function extractBearerToken(request: Request): string | null {
  const header = request.headers.get("authorization");
  if (!header) return null;
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return match?.[1] ?? null;
}

export async function getCallerFromBearer(
  request: Request,
): Promise<BearerCaller | null> {
  const raw = extractBearerToken(request);
  if (!raw) return null;

  const verified = await verifyToken(getDb(), raw);
  if (!verified) return null;

  return {
    userId: verified.userId,
    tokenId: verified.tokenId,
    authType: "bearer",
  };
}

export async function requireSessionCaller(
  request: Request,
): Promise<
  | { caller: SessionCaller; response?: never }
  | { caller?: never; response: NextResponse }
> {
  const caller = await getCallerFromSession(request);
  if (!caller) {
    return {
      response: jsonError(401, "UNAUTHORIZED", "Please log in to continue."),
    };
  }
  return { caller };
}

export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) {
    return true;
  }
  const cfg = getConfig();
  const allowed = new Set<string>();
  try {
    allowed.add(new URL(cfg.APP_URL).origin);
  } catch {
    // ignore malformed
  }
  try {
    allowed.add(new URL(cfg.BETTER_AUTH_URL).origin);
  } catch {
    // ignore malformed
  }
  try {
    allowed.add(new URL(request.url).origin);
  } catch {
    // ignore malformed
  }
  return allowed.has(origin);
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}
