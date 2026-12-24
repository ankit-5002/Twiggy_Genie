import { describe, expect, it } from "vitest";
import {
  buildOrderTimeline,
  canCancelOrder,
  computeMinutesRemaining,
  getReachedOrderEvents,
  orderStatus,
} from "@/domain/lifecycle";

describe("order lifecycle", () => {
  const placedAt = new Date("2026-12-24T12:00:00.000Z");

  it("computes scheduled timestamps and hits every status boundary", () => {
    // prep=15 min, travel=10 min, simSpeed=30 -> prep=30s, travel=20s
    const timeline = buildOrderTimeline(placedAt, 15, 10, 30);
    expect(timeline.acceptedAt.getTime() - placedAt.getTime()).toBe(15_000);
    expect(timeline.preparingAt.getTime() - placedAt.getTime()).toBe(45_000);
    expect(timeline.outForDeliveryAt.getTime() - placedAt.getTime()).toBe(75_000);
    expect(timeline.deliveredAt.getTime() - placedAt.getTime()).toBe(95_000);

    const order = { ...timeline, cancelledAt: null, etaMinutes: 30 };

    expect(orderStatus(order, placedAt)).toBe("PLACED");
    expect(orderStatus(order, new Date(placedAt.getTime() + 14_999))).toBe("PLACED");
    expect(orderStatus(order, new Date(placedAt.getTime() + 15_000))).toBe("ACCEPTED");
    expect(orderStatus(order, new Date(placedAt.getTime() + 44_999))).toBe("ACCEPTED");
    expect(orderStatus(order, new Date(placedAt.getTime() + 45_000))).toBe("PREPARING");
    expect(orderStatus(order, new Date(placedAt.getTime() + 74_999))).toBe("PREPARING");
    expect(orderStatus(order, new Date(placedAt.getTime() + 75_000))).toBe("OUT_FOR_DELIVERY");
    expect(orderStatus(order, new Date(placedAt.getTime() + 94_999))).toBe("OUT_FOR_DELIVERY");
    expect(orderStatus(order, new Date(placedAt.getTime() + 95_000))).toBe("DELIVERED");
  });

  it("allows cancel strictly before out_for_delivery_at and CANCELLED wins", () => {
    const timeline = buildOrderTimeline(placedAt, 15, 10, 30);
    const active = { ...timeline, cancelledAt: null };

    expect(canCancelOrder(active, new Date(timeline.outForDeliveryAt.getTime() - 1))).toBe(true);
    expect(canCancelOrder(active, timeline.outForDeliveryAt)).toBe(false);

    const cancelled = {
      ...timeline,
      cancelledAt: new Date(placedAt.getTime() + 20_000),
    };
    expect(canCancelOrder(cancelled, placedAt)).toBe(false);
    expect(orderStatus(cancelled, new Date(placedAt.getTime() + 500_000))).toBe("CANCELLED");

    expect(getReachedOrderEvents(cancelled, new Date(placedAt.getTime() + 500_000)).map((e) => e.status)).toEqual([
      "PLACED",
      "ACCEPTED",
      "CANCELLED",
    ]);
  });

  it("respects a changed SIM_SPEED", () => {
    const fast = buildOrderTimeline(placedAt, 30, 15, 60);
    // prep=30s, travel=15s -> out=75s, delivered=90s
    expect(fast.outForDeliveryAt.getTime() - placedAt.getTime()).toBe(75_000);
    expect(fast.deliveredAt.getTime() - placedAt.getTime()).toBe(90_000);
  });

  it("computes remaining minutes from eta and stops at 0", () => {
    const timeline = buildOrderTimeline(placedAt, 15, 10, 30);
    const order = { ...timeline, cancelledAt: null, etaMinutes: 30 };

    expect(computeMinutesRemaining(order, placedAt)).toBe(30);
    const halfway = new Date(placedAt.getTime() + 47_500);
    expect(computeMinutesRemaining(order, halfway)).toBe(15);
    expect(computeMinutesRemaining(order, timeline.deliveredAt)).toBe(0);
    expect(
      computeMinutesRemaining({ ...order, cancelledAt: placedAt }, placedAt),
    ).toBe(0);
  });
});
