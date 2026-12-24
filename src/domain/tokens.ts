import { createHash, randomBytes } from "node:crypto";
import type { TokenKind } from "./constants";

export const TOKEN_PREFIX = "tw_";

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

export function generateBearerToken(): string {
  return `${TOKEN_PREFIX}${randomBytes(32).toString("base64url")}`;
}

export function generateOpaqueId(prefix: string): string {
  return `${prefix}${randomBytes(12).toString("base64url")}`;
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function hashWithSalt(value: string, salt: string): string {
  return createHash("sha256").update(`${salt}:${value}`).digest("hex");
}

export function computeTokenExpiry(createdAt: Date, kind: TokenKind): Date {
  const base = createdAt.getTime();
  switch (kind) {
    case "eval":
      return new Date(base + 30 * DAY_MS);
    case "user":
      return new Date(base + 90 * DAY_MS);
    case "session":
      return new Date(base + 15 * MINUTE_MS);
  }
}
