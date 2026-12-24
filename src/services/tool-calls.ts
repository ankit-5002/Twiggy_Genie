import type { AppDb } from "@/db/client";
import { toolCalls } from "@/db/schema";

export interface ToolCallLogInput {
  userId: string | null;
  tokenId: string | null;
  tool: string;
  ok: boolean;
  errorCode: string | null;
  durationMs: number;
}

// Arguments and results are NEVER stored because they can contain personal data.
export async function logToolCall(
  db: AppDb,
  entry: ToolCallLogInput,
): Promise<void> {
  try {
    await db.insert(toolCalls).values({
      userId: entry.userId,
      tokenId: entry.tokenId,
      tool: entry.tool,
      ok: entry.ok,
      errorCode: entry.errorCode,
      durationMs: Math.max(0, Math.round(entry.durationMs)),
    });
  } catch {
    // Logging is best-effort and must never mask a tool result.
  }
}
