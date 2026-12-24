import { sql } from "drizzle-orm";
import type { AppDb } from "@/db/client";
import { rateLimits } from "@/db/schema";
import { hashWithSalt } from "@/domain/tokens";

export interface RateLimitCheckInput {
  key: string;
  limit: number;
  windowSeconds: number;
  now?: Date;
}

export interface RateLimitResult {
  allowed: boolean;
  count: number;
  limit: number;
  retryAfterSeconds: number;
}

export function getWindowStart(now: Date, windowSeconds: number): Date {
  const windowMs = windowSeconds * 1000;
  return new Date(Math.floor(now.getTime() / windowMs) * windowMs);
}

export function hashClientIp(ip: string, salt: string): string {
  return hashWithSalt(ip.trim() || "unknown", salt);
}

export async function checkRateLimit(
  db: AppDb,
  input: RateLimitCheckInput,
): Promise<RateLimitResult> {
  const now = input.now ?? new Date();
  const windowStart = getWindowStart(now, input.windowSeconds);
  const windowEndMs = windowStart.getTime() + input.windowSeconds * 1000;

  const [row] = await db
    .insert(rateLimits)
    .values({
      key: input.key,
      windowStart,
      count: 1,
    })
    .onConflictDoUpdate({
      target: [rateLimits.key, rateLimits.windowStart],
      set: {
        count: sql`${rateLimits.count} + 1`,
      },
    })
    .returning({ count: rateLimits.count });

  const count = row?.count ?? 1;
  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((windowEndMs - now.getTime()) / 1000),
  );

  return {
    allowed: count <= input.limit,
    count,
    limit: input.limit,
    retryAfterSeconds,
  };
}
