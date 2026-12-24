import {
  DEFAULT_SIM_SPEED,
  type LifecycleStatus,
  type OrderStatus,
} from "./constants";

export interface OrderTimeline {
  placedAt: Date;
  acceptedAt: Date;
  preparingAt: Date;
  outForDeliveryAt: Date;
  deliveredAt: Date;
}

export interface OrderForStatus extends OrderTimeline {
  cancelledAt: Date | null;
  etaMinutes?: number;
}

export interface OrderEventEntry {
  status: OrderStatus;
  at: Date;
}

const ACCEPTED_OFFSET_MS = 15_000;
const PREPARING_OFFSET_MS = 45_000;

export function buildOrderTimeline(
  placedAt: Date,
  prepMinutes: number,
  travelMinutes: number,
  simSpeed: number = DEFAULT_SIM_SPEED,
): OrderTimeline {
  const placedMs = placedAt.getTime();
  const acceptedMs = placedMs + ACCEPTED_OFFSET_MS;
  const preparingMs = placedMs + PREPARING_OFFSET_MS;
  const prepSimMs = (prepMinutes * 60_000) / simSpeed;
  const travelSimMs = (travelMinutes * 60_000) / simSpeed;
  const outForDeliveryMs = preparingMs + prepSimMs;
  const deliveredMs = outForDeliveryMs + travelSimMs;

  return {
    placedAt: new Date(placedMs),
    acceptedAt: new Date(acceptedMs),
    preparingAt: new Date(preparingMs),
    outForDeliveryAt: new Date(outForDeliveryMs),
    deliveredAt: new Date(deliveredMs),
  };
}

export function orderStatus(order: OrderForStatus, now: Date): OrderStatus {
  if (order.cancelledAt !== null) {
    return "CANCELLED";
  }
  const nowMs = now.getTime();
  if (nowMs >= order.deliveredAt.getTime()) {
    return "DELIVERED";
  }
  if (nowMs >= order.outForDeliveryAt.getTime()) {
    return "OUT_FOR_DELIVERY";
  }
  if (nowMs >= order.preparingAt.getTime()) {
    return "PREPARING";
  }
  if (nowMs >= order.acceptedAt.getTime()) {
    return "ACCEPTED";
  }
  return "PLACED";
}

export function canCancelOrder(order: OrderForStatus, now: Date): boolean {
  if (order.cancelledAt !== null) {
    return false;
  }
  return now.getTime() < order.outForDeliveryAt.getTime();
}

export function computeMinutesRemaining(
  order: OrderForStatus,
  now: Date,
): number {
  const status = orderStatus(order, now);
  if (status === "DELIVERED" || status === "CANCELLED") {
    return 0;
  }

  const totalSimMs = order.deliveredAt.getTime() - order.placedAt.getTime();
  const remainingSimMs = Math.max(
    0,
    order.deliveredAt.getTime() - now.getTime(),
  );
  if (totalSimMs <= 0) {
    return 0;
  }

  if (order.etaMinutes !== undefined && order.etaMinutes > 0) {
    const scaled = (remainingSimMs / totalSimMs) * order.etaMinutes;
    return Math.max(1, Math.min(order.etaMinutes, Math.ceil(scaled)));
  }

  return Math.max(1, Math.ceil(remainingSimMs / 60_000));
}

export function getReachedOrderEvents(
  order: OrderForStatus,
  now: Date,
): OrderEventEntry[] {
  const nowMs = now.getTime();
  const schedule: readonly { status: LifecycleStatus; at: Date }[] = [
    { status: "PLACED", at: order.placedAt },
    { status: "ACCEPTED", at: order.acceptedAt },
    { status: "PREPARING", at: order.preparingAt },
    { status: "OUT_FOR_DELIVERY", at: order.outForDeliveryAt },
    { status: "DELIVERED", at: order.deliveredAt },
  ];

  if (order.cancelledAt !== null) {
    const cancelMs = order.cancelledAt.getTime();
    const events: OrderEventEntry[] = schedule
      .filter((step) => step.at.getTime() <= cancelMs)
      .map((step) => ({ status: step.status, at: step.at }));
    events.push({ status: "CANCELLED", at: order.cancelledAt });
    return events;
  }

  return schedule
    .filter((step) => step.at.getTime() <= nowMs)
    .map((step) => ({ status: step.status, at: step.at }));
}
