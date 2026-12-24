import { desc, eq, inArray } from "drizzle-orm";
import type { AppDb } from "@/db/client";
import { orderItems, orders, restaurants } from "@/db/schema";

export async function getCustomerUsualsSummary(
  db: AppDb,
  userId: string,
): Promise<string | null> {
  const recentOrders = await db
    .select({
      id: orders.id,
      restaurantId: orders.restaurantId,
      restaurantName: restaurants.name,
    })
    .from(orders)
    .innerJoin(restaurants, eq(orders.restaurantId, restaurants.id))
    .where(eq(orders.userId, userId))
    .orderBy(desc(orders.createdAt))
    .limit(20);

  if (recentOrders.length === 0) {
    return null;
  }

  const orderIds = recentOrders.map((o) => o.id);
  const items = await db
    .select({
      orderId: orderItems.orderId,
      dishName: orderItems.dishName,
      quantity: orderItems.quantity,
    })
    .from(orderItems)
    .where(inArray(orderItems.orderId, orderIds));

  const restCounts = new Map<string, number>();
  for (const o of recentOrders) {
    restCounts.set(o.restaurantName, (restCounts.get(o.restaurantName) ?? 0) + 1);
  }
  const topRest = [...restCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];

  const dishCounts = new Map<string, number>();
  for (const item of items) {
    dishCounts.set(
      item.dishName,
      (dishCounts.get(item.dishName) ?? 0) + item.quantity,
    );
  }
  const topDish = [...dishCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];

  if (!topDish && !topRest) return null;
  if (topDish && topRest) return `${topDish} from ${topRest}`;
  return topDish ?? topRest ?? null;
}
