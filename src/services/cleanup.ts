import { and, eq, inArray, isNull, lt } from "drizzle-orm";
import type { AppDb } from "@/db/client";
import {
  groupOrders,
  orderConfirmations,
  orders,
  rateLimits,
  toolCalls,
  user,
} from "@/db/schema";

const DAY_MS = 86_400_000;

export interface CleanupOptions {
  now?: Date;
  batchSize?: number;
}

export async function runLazyCleanup(
  db: AppDb,
  options?: CleanupOptions,
): Promise<void> {
  const now = options?.now ?? new Date();
  const batchSize = options?.batchSize ?? 200;

  const sevenDaysAgo = new Date(now.getTime() - 7 * DAY_MS);
  const oneDayAgo = new Date(now.getTime() - DAY_MS);
  const fourteenDaysAgo = new Date(now.getTime() - 14 * DAY_MS);

  // 1. Delete eval users older than 7 days (delete their orders first so lines/events cascade)
  const staleEvalUsers = await db
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.isEval, true), lt(user.createdAt, sevenDaysAgo)))
    .limit(batchSize);

  if (staleEvalUsers.length > 0) {
    const staleIds = staleEvalUsers.map((u) => u.id);
    await db.delete(orders).where(inArray(orders.userId, staleIds));
    await db.delete(user).where(inArray(user.id, staleIds));
  }

  // 2. Unconsumed confirmations older than 1 day
  const staleConfirmations = await db
    .select({ id: orderConfirmations.id })
    .from(orderConfirmations)
    .where(
      and(
        isNull(orderConfirmations.consumedAt),
        lt(orderConfirmations.createdAt, oneDayAgo),
      ),
    )
    .limit(batchSize);

  if (staleConfirmations.length > 0) {
    await db.delete(orderConfirmations).where(
      inArray(
        orderConfirmations.id,
        staleConfirmations.map((c) => c.id),
      ),
    );
  }

  // 3. Expired group orders older than 1 day
  const staleGroups = await db
    .select({ id: groupOrders.id })
    .from(groupOrders)
    .where(lt(groupOrders.expiresAt, oneDayAgo))
    .limit(batchSize);

  if (staleGroups.length > 0) {
    await db.delete(groupOrders).where(
      inArray(
        groupOrders.id,
        staleGroups.map((g) => g.id),
      ),
    );
  }

  // 4. Rate limit buckets older than 1 day
  await db.delete(rateLimits).where(lt(rateLimits.windowStart, oneDayAgo));

  // 5. Tool call logs older than 14 days
  const staleCalls = await db
    .select({ id: toolCalls.id })
    .from(toolCalls)
    .where(lt(toolCalls.createdAt, fourteenDaysAgo))
    .limit(batchSize);

  if (staleCalls.length > 0) {
    await db.delete(toolCalls).where(
      inArray(
        toolCalls.id,
        staleCalls.map((c) => c.id),
      ),
    );
  }
}
