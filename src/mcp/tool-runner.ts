import type { AppDb } from "@/db/client";
import { getDb } from "@/db/client";
import { ServiceError } from "@/services/errors";
import { checkRateLimit } from "@/services/rate-limit";
import { logToolCall } from "@/services/tool-calls";
import { formatToolError, type McpToolErrorPayload } from "./errors";

export const MCP_RATE_LIMIT_PER_MIN = 600;

export interface McpCallerContext {
  userId: string;
  tokenId: string;
}

export interface McpHandlerExtra {
  http?: {
    authInfo?: {
      token?: string;
      clientId?: string;
      scopes?: string[];
      extra?: Record<string, unknown>;
    };
  };
}

export interface McpToolSuccessPayload<T> {
  [key: string]: unknown;
  content: [{ type: "text"; text: string }];
  structuredContent: T;
}

export type McpToolResult<T> = McpToolSuccessPayload<T> | McpToolErrorPayload;

export function extractCallerFromMcpContext(
  ctx: McpHandlerExtra | undefined,
): McpCallerContext | null {
  const extra = ctx?.http?.authInfo?.extra;
  const userId = typeof extra?.userId === "string" ? extra.userId : null;
  const tokenId = typeof extra?.tokenId === "string" ? extra.tokenId : null;
  if (!userId || !tokenId) {
    return null;
  }
  return { userId, tokenId };
}

export async function runMcpTool<T extends Record<string, unknown>>(options: {
  tool: string;
  ctx: McpHandlerExtra | undefined;
  db?: AppDb;
  execute: (caller: McpCallerContext, db: AppDb) => Promise<T>;
}): Promise<McpToolResult<T>> {
  const startedAt = Date.now();
  const db = options.db ?? getDb();
  const caller = extractCallerFromMcpContext(options.ctx);

  if (!caller) {
    await logToolCall(db, {
      userId: null,
      tokenId: null,
      tool: options.tool,
      ok: false,
      errorCode: "UNAUTHORIZED",
      durationMs: Date.now() - startedAt,
    });
    return formatToolError(
      "UNAUTHORIZED",
      "Authentication required. Provide a valid Bearer token.",
    );
  }

  try {
    const rate = await checkRateLimit(db, {
      key: `mcp:${caller.tokenId}`,
      limit: MCP_RATE_LIMIT_PER_MIN,
      windowSeconds: 60,
    });
    if (!rate.allowed) {
      await logToolCall(db, {
        userId: caller.userId,
        tokenId: caller.tokenId,
        tool: options.tool,
        ok: false,
        errorCode: "RATE_LIMITED",
        durationMs: Date.now() - startedAt,
      });
      return formatToolError("RATE_LIMITED", undefined, {
        retry_after_seconds: rate.retryAfterSeconds,
      });
    }

    const result = await options.execute(caller, db);
    await logToolCall(db, {
      userId: caller.userId,
      tokenId: caller.tokenId,
      tool: options.tool,
      ok: true,
      errorCode: null,
      durationMs: Date.now() - startedAt,
    });
    return {
      content: [{ type: "text", text: JSON.stringify(result) }],
      structuredContent: result,
    };
  } catch (err) {
    if (err instanceof ServiceError) {
      await logToolCall(db, {
        userId: caller.userId,
        tokenId: caller.tokenId,
        tool: options.tool,
        ok: false,
        errorCode: err.code,
        durationMs: Date.now() - startedAt,
      });
      return formatToolError(err.code, err.message, err.details);
    }

    await logToolCall(db, {
      userId: caller.userId,
      tokenId: caller.tokenId,
      tool: options.tool,
      ok: false,
      errorCode: "INTERNAL_ERROR",
      durationMs: Date.now() - startedAt,
    });
    return formatToolError(
      "INTERNAL_ERROR",
      "Something went wrong while running this tool. Try again.",
    );
  }
}
