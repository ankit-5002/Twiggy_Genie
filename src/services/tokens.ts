import { and, desc, eq, isNull, lt, or } from "drizzle-orm";
import type { AppDb } from "@/db/client";
import { apiTokens } from "@/db/schema";
import type { TokenKind } from "@/domain/constants";
import {
  computeTokenExpiry,
  generateBearerToken,
  generateOpaqueId,
  hashToken,
} from "@/domain/tokens";

const LAST_USED_THROTTLE_MS = 60_000;

export interface CreatedToken {
  id: string;
  token: string;
  kind: TokenKind;
  label: string | null;
  createdAt: Date;
  expiresAt: Date;
}

export interface TokenMetadata {
  id: string;
  kind: TokenKind;
  label: string | null;
  createdAt: Date;
  expiresAt: Date;
  lastUsedAt: Date | null;
  revokedAt: Date | null;
}

export interface VerifiedToken {
  userId: string;
  tokenId: string;
  kind: TokenKind;
}

export async function createToken(
  db: AppDb,
  userId: string,
  options: { kind: TokenKind; label?: string | null; now?: Date },
): Promise<CreatedToken> {
  const now = options.now ?? new Date();
  const id = generateOpaqueId("tok_");
  const rawToken = generateBearerToken();
  const tokenHash = hashToken(rawToken);
  const expiresAt = computeTokenExpiry(now, options.kind);
  const label = options.label?.trim() || null;

  await db.insert(apiTokens).values({
    id,
    userId,
    tokenHash,
    kind: options.kind,
    label,
    createdAt: now,
    expiresAt,
  });

  // Return plaintext token once; it is never stored or logged.
  return {
    id,
    token: rawToken,
    kind: options.kind,
    label,
    createdAt: now,
    expiresAt,
  };
}

export async function verifyToken(
  db: AppDb,
  rawToken: string,
  now: Date = new Date(),
): Promise<VerifiedToken | null> {
  const trimmed = rawToken.trim();
  if (!trimmed || !trimmed.startsWith("tw_")) {
    return null;
  }

  const tokenHash = hashToken(trimmed);
  const rows = await db
    .select({
      id: apiTokens.id,
      userId: apiTokens.userId,
      kind: apiTokens.kind,
      expiresAt: apiTokens.expiresAt,
      revokedAt: apiTokens.revokedAt,
      lastUsedAt: apiTokens.lastUsedAt,
    })
    .from(apiTokens)
    .where(eq(apiTokens.tokenHash, tokenHash))
    .limit(1);

  const row = rows[0];
  if (!row) return null;
  if (row.revokedAt !== null) return null;
  if (row.expiresAt.getTime() <= now.getTime()) return null;

  // Throttle last_used_at writes to at most once per minute per token.
  const throttleCutoff = new Date(now.getTime() - LAST_USED_THROTTLE_MS);
  if (
    row.lastUsedAt === null ||
    row.lastUsedAt.getTime() < throttleCutoff.getTime()
  ) {
    await db
      .update(apiTokens)
      .set({ lastUsedAt: now })
      .where(
        and(
          eq(apiTokens.id, row.id),
          or(
            isNull(apiTokens.lastUsedAt),
            lt(apiTokens.lastUsedAt, throttleCutoff),
          ),
        ),
      );
  }

  return {
    userId: row.userId,
    tokenId: row.id,
    kind: row.kind as TokenKind,
  };
}

export async function listTokens(
  db: AppDb,
  userId: string,
  options?: { kind?: TokenKind | "all" },
): Promise<TokenMetadata[]> {
  const kindFilter = options?.kind ?? "user";
  const whereClause =
    kindFilter === "all"
      ? and(eq(apiTokens.userId, userId), isNull(apiTokens.revokedAt))
      : and(
          eq(apiTokens.userId, userId),
          eq(apiTokens.kind, kindFilter),
          isNull(apiTokens.revokedAt),
        );

  const rows = await db
    .select({
      id: apiTokens.id,
      kind: apiTokens.kind,
      label: apiTokens.label,
      createdAt: apiTokens.createdAt,
      expiresAt: apiTokens.expiresAt,
      lastUsedAt: apiTokens.lastUsedAt,
      revokedAt: apiTokens.revokedAt,
    })
    .from(apiTokens)
    .where(whereClause)
    .orderBy(desc(apiTokens.createdAt));

  return rows.map((row) => ({
    ...row,
    kind: row.kind as TokenKind,
  }));
}

export async function cleanupExpiredSessionTokens(
  db: AppDb,
  userId: string,
  now: Date = new Date(),
): Promise<number> {
  const deleted = await db
    .delete(apiTokens)
    .where(
      and(
        eq(apiTokens.userId, userId),
        eq(apiTokens.kind, "session"),
        lt(apiTokens.expiresAt, now),
      ),
    )
    .returning({ id: apiTokens.id });

  return deleted.length;
}

export async function revokeToken(
  db: AppDb,
  userId: string,
  tokenId: string,
  now: Date = new Date(),
): Promise<boolean> {
  const updated = await db
    .update(apiTokens)
    .set({ revokedAt: now })
    .where(
      and(
        eq(apiTokens.id, tokenId),
        eq(apiTokens.userId, userId),
        isNull(apiTokens.revokedAt),
      ),
    )
    .returning({ id: apiTokens.id });

  return updated.length > 0;
}
