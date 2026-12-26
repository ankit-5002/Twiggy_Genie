"use client";

import React, { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bike,
  Check,
  ChefHat,
  ChevronRight,
  MapPin,
  PackageCheck,
  ReceiptText,
  RotateCcw,
  Store,
  Timer,
  XCircle,
} from "lucide-react";
import { useCart } from "./CartContext";
import { Modal } from "./primitives";
import { useToast } from "./ToastProvider";
import type { ApiOrder } from "./types";
import type { OrderStatus } from "@/domain/constants";
import type { DeliveryRouteInfo } from "@/services/catalogue";
import { getDishImage } from "@/lib/food-images";
import {
  formatDate,
  formatMinutes,
  formatOrderStatus,
  formatRupees,
  formatTime,
} from "@/lib/format";
import { cn } from "@/lib/utils";

const RouteMap = dynamic(() => import("./RouteMap"), {
  ssr: false,
  loading: () => (
    <div className="animate-skeleton h-[190px] w-full rounded-xl bg-[var(--surface-warm)]" />
  ),
});

const STEPS: readonly {
  status: OrderStatus;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
  { status: "ACCEPTED", label: "Accepted", Icon: Check },
  { status: "PREPARING", label: "Preparing", Icon: ChefHat },
  { status: "OUT_FOR_DELIVERY", label: "On the way", Icon: Bike },
  { status: "DELIVERED", label: "Delivered", Icon: PackageCheck },
];

export function OrderTrackingClient({
  initialOrder,
  routeInfo,
}: {
  initialOrder: ApiOrder;
  routeInfo?: DeliveryRouteInfo | null;
}) {
  const router = useRouter();
  const { refreshCart, refreshActiveOrder } = useCart();
  const { showToast } = useToast();

  const [order, setOrder] = useState<ApiOrder>(initialOrder);
  const [reconnecting, setReconnecting] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [reordering, setReordering] = useState(false);

  const refetchOrder = useCallback(async () => {
    try {
      const res = await fetch(`/api/orders/${order.id}`, { cache: "no-store" });
      if (res.ok) {
        const next = (await res.json()) as ApiOrder;
        setOrder(next);
        void refreshActiveOrder();
      }
    } catch {
      // ignore transient poll error
    }
  }, [order.id, refreshActiveOrder]);

  // Live updates via Server-Sent Events with graceful polling fallback
  useEffect(() => {
    if (order.status === "DELIVERED" || order.status === "CANCELLED") {
      return;
    }

    const es = new EventSource(`/api/orders/${order.id}/stream`);
    let fallbackPoll: number | null = null;

    es.addEventListener("status", () => {
      setReconnecting(false);
      void refetchOrder();
    });

    es.onerror = () => {
      setReconnecting(true);
      if (fallbackPoll === null) {
        fallbackPoll = window.setInterval(() => {
          void refetchOrder();
        }, 4000);
      }
    };

    es.onopen = () => {
      setReconnecting(false);
    };

    return () => {
      es.close();
      if (fallbackPoll !== null) {
        window.clearInterval(fallbackPoll);
      }
    };
  }, [order.id, order.status, refetchOrder]);

  async function handleCancel() {
    setCancelling(true);
    try {
      const res = await fetch(`/api/orders/${order.id}/cancel`, {
        method: "POST",
      });
      const json = (await res.json()) as ApiOrder & {
        error?: { message?: string };
      };
      if (!res.ok) {
        showToast(
          json.error?.message ?? "This order can no longer be cancelled.",
          "error",
        );
        setCancelOpen(false);
        await refetchOrder();
        return;
      }
      setOrder(json);
      setCancelOpen(false);
      void refreshActiveOrder();
      showToast("Order cancelled", "info");
    } catch {
      showToast("Could not cancel. Please try again.", "error");
    } finally {
      setCancelling(false);
    }
  }

  async function handleOrderAgain() {
    setReordering(true);
    let added = 0;
    for (const item of order.items) {
      const res = await fetch("/api/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dish_id: item.dish_id,
          quantity: item.quantity,
          replace_cart: added === 0,
        }),
      });
      if (res.ok) added += 1;
    }
    await refreshCart();
    setReordering(false);
    if (added > 0) router.push("/cart");
    else showToast("Nothing could be added.", "error");
  }

  const isDelivered = order.status === "DELIVERED";
  const isCancelled = order.status === "CANCELLED";
  const isActive = !isDelivered && !isCancelled;
  const activeIdx =
    order.status === "PLACED"
      ? -1
      : STEPS.findIndex((s) => s.status === order.status);
  const deliveredEvent = order.history.find((h) => h.status === "DELIVERED");
  const cancelledEvent = order.history.find((h) => h.status === "CANCELLED");
  const firstItem = order.items[0];
  const heroImage = getDishImage(
    firstItem?.dish_name ?? order.restaurant_name,
    firstItem?.dish_id ?? order.restaurant_id,
  );

  const heroTitle = isDelivered
    ? "Order delivered"
    : isCancelled
      ? "Order cancelled"
      : order.status === "OUT_FOR_DELIVERY"
        ? "On the way to you"
        : order.status === "PREPARING"
          ? "Preparing your food"
          : formatOrderStatus(order.status);

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/orders"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ink-muted)] transition-colors hover:text-[var(--brand-cta)]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to orders
        </Link>

        {reconnecting && isActive && (
          <span className="rounded-full bg-[var(--warning-tint)] px-3 py-1 text-xs font-semibold text-[var(--warning)]">
            Reconnecting live updates...
          </span>
        )}
      </div>

      {/* Editorial dark hero banner */}
      <section className="relative overflow-hidden rounded-3xl bg-[var(--ink)] text-white">
        <div
          className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 sm:block"
          aria-hidden="true"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={heroImage}
            alt=""
            className={cn(
              "h-full w-full object-cover opacity-80",
              isCancelled && "grayscale opacity-45",
            )}
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[var(--ink)] via-[var(--ink)]/75 to-transparent" />
        </div>

        <div className="relative z-10 flex flex-col justify-between gap-5 p-6 sm:max-w-[66%] sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-white/15 bg-white/10 px-3 py-1 font-mono text-xs font-semibold tracking-wide text-white/95">
              {order.display_number}
            </span>
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold",
                isDelivered && "bg-[var(--success)] text-white",
                isCancelled && "bg-[var(--error)] text-white",
                isActive && "bg-[var(--brand)] text-white",
              )}
            >
              {isDelivered ? (
                <Check className="h-3.5 w-3.5 stroke-[2.5]" />
              ) : isCancelled ? (
                <XCircle className="h-3.5 w-3.5" />
              ) : (
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" />
              )}
              {formatOrderStatus(order.status)}
            </span>
          </div>

          <div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              {heroTitle}
            </h1>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-white/80">
              <span>{order.restaurant_name}</span>
              <span aria-hidden="true">·</span>
              {isDelivered && deliveredEvent ? (
                <span>Delivered at {formatTime(deliveredEvent.at)}</span>
              ) : isCancelled && cancelledEvent ? (
                <span>Cancelled at {formatTime(cancelledEvent.at)}</span>
              ) : isActive && order.minutes_remaining > 0 ? (
                <span className="inline-flex items-center gap-1 font-semibold text-white">
                  <Timer className="h-4 w-4 shrink-0" />
                  Arriving in about {formatMinutes(order.minutes_remaining)}
                </span>
              ) : (
                <span>Placed {formatDate(order.placed_at)}</span>
              )}
            </p>
          </div>
        </div>
      </section>

      {/* Main 2-column content */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_340px]">
        {/* Left column: progress + items */}
        <div className="space-y-5">
          {/* Progress Tracker */}
          <section
            className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5 sm:p-6"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            <div className="mb-5 flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[var(--ink)]">
                Delivery progress
              </h2>
              <span className="font-mono text-xs text-[var(--ink-muted)]">
                {formatDate(order.placed_at)}, {formatTime(order.placed_at)}
              </span>
            </div>

            {isCancelled ? (
              <div className="flex items-center gap-3 rounded-xl bg-[var(--error-tint)] px-4 py-3.5 text-sm text-[var(--error)]">
                <XCircle className="h-5 w-5 shrink-0" />
                <div>
                  <p className="font-semibold">This order was cancelled</p>
                  <p className="mt-0.5 text-xs opacity-90">
                    {cancelledEvent
                      ? `Cancelled at ${formatTime(cancelledEvent.at)}. `
                      : ""}
                    No charge was collected (pay on delivery).
                  </p>
                </div>
              </div>
            ) : (
              <ol
                className="grid grid-cols-4 gap-0"
                aria-label="Order progress"
              >
                {STEPS.map((step, idx) => {
                  const done = idx < activeIdx || isDelivered;
                  const current = idx === activeIdx && !isDelivered;
                  const ev = order.history.find(
                    (h) => h.status === step.status,
                  );
                  const leftDone = idx <= activeIdx || isDelivered;
                  const rightDone = idx < activeIdx || isDelivered;
                  const StepIcon = step.Icon;

                  return (
                    <li
                      key={step.status}
                      className="relative flex flex-col items-center text-center"
                    >
                      {idx > 0 && (
                        <span
                          aria-hidden="true"
                          className={cn(
                            "absolute left-0 top-5 h-0.5 w-1/2 -translate-y-1/2",
                            leftDone
                              ? "bg-[var(--success)]"
                              : "bg-[var(--line)]",
                          )}
                        />
                      )}
                      {idx < STEPS.length - 1 && (
                        <span
                          aria-hidden="true"
                          className={cn(
                            "absolute right-0 top-5 h-0.5 w-1/2 -translate-y-1/2",
                            rightDone
                              ? "bg-[var(--success)]"
                              : "bg-[var(--line)]",
                          )}
                        />
                      )}
                      <span
                        className={cn(
                          "relative z-10 flex h-10 w-10 items-center justify-center rounded-full transition-colors",
                          done
                            ? "bg-[var(--success)] text-white"
                            : current
                              ? "border-2 border-[var(--brand)] bg-[var(--brand-tint)] text-[var(--brand-cta)] ring-4 ring-[var(--brand)]/15"
                              : "border border-[var(--line)] bg-[var(--surface-warm)] text-[var(--ink-muted)]",
                        )}
                      >
                        <StepIcon className="h-4 w-4 stroke-[2.2]" />
                      </span>
                      <span
                        className={cn(
                          "mt-2.5 text-xs font-bold leading-tight sm:text-[13px]",
                          done || current
                            ? "text-[var(--ink)]"
                            : "text-[var(--ink-muted)]",
                        )}
                      >
                        {step.label}
                      </span>
                      <span className="mt-0.5 min-h-[16px] font-mono text-[11px] tabular-nums text-[var(--ink-muted)]">
                        {ev ? formatTime(ev.at) : "—"}
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}

            {routeInfo && !isCancelled && (
              <div className="mt-5 space-y-2 border-t border-[var(--line)] pt-5">
                <RouteMap
                  restaurantLat={routeInfo.restaurantLat}
                  restaurantLng={routeInfo.restaurantLng}
                  restaurantName={routeInfo.restaurantName}
                  customerLat={routeInfo.customerLat}
                  customerLng={routeInfo.customerLng}
                  customerLabel={
                    routeInfo.customerIsCityCentre
                      ? "City centre"
                      : "Your delivery spot"
                  }
                  className="h-[190px]"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                  <span>
                    <strong className="font-mono font-semibold text-[var(--ink)]">
                      {routeInfo.distanceKm.toFixed(1)} km
                    </strong>{" "}
                    route distance
                  </span>
                  <span className="font-mono tabular-nums">
                    Prep {routeInfo.prepMinutes}m + Delivery{" "}
                    {routeInfo.travelMinutes + routeInfo.handoverMinutes}m ={" "}
                    <strong className="font-semibold text-[var(--ink)]">
                      {formatMinutes(order.eta_minutes)}
                    </strong>
                  </span>
                </div>
              </div>
            )}
          </section>

          {/* Items Ordered */}
          <section
            className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            <div className="flex items-center justify-between gap-3 border-b border-[var(--line)] bg-[var(--surface-warm)]/60 px-5 py-3.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--brand-tint)] text-[var(--brand-cta)]">
                  <Store className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-bold text-[var(--ink)]">
                    Items from {order.restaurant_name}
                  </h2>
                  <p className="text-[11px] text-[var(--ink-muted)]">
                    {order.items.reduce((sum, i) => sum + i.quantity, 0)} item
                    {order.items.reduce((sum, i) => sum + i.quantity, 0) === 1
                      ? ""
                      : "s"}
                  </p>
                </div>
              </div>
              <Link
                href={`/restaurants/${order.restaurant_id}`}
                className="inline-flex shrink-0 items-center gap-0.5 text-xs font-semibold text-[var(--brand-cta)] hover:underline"
              >
                Visit menu
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <ul className="divide-y divide-[var(--line)] px-5">
              {order.items.map((item) => {
                const dishImg = getDishImage(item.dish_name, item.dish_id);
                return (
                  <li
                    key={`${item.dish_id}-${item.member_name ?? "solo"}`}
                    className="flex items-center justify-between gap-3.5 py-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={dishImg}
                        alt={item.dish_name}
                        className="h-14 w-14 shrink-0 rounded-xl bg-[var(--surface-warm)] object-cover"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex h-5 shrink-0 items-center rounded-md bg-[var(--surface-warm)] px-1.5 font-mono text-[11px] font-bold tabular-nums text-[var(--ink)]">
                            {item.quantity}×
                          </span>
                          <p className="truncate text-sm font-semibold text-[var(--ink)]">
                            {item.dish_name}
                          </p>
                        </div>
                        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--ink-muted)]">
                          <span className="font-mono tabular-nums">
                            {formatRupees(item.unit_price)} each
                          </span>
                          {item.member_name && (
                            <span className="rounded-full bg-[var(--brand-tint)] px-2 py-0.5 text-[10px] font-semibold text-[var(--brand-cta)]">
                              {item.member_name}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <span className="shrink-0 font-mono text-sm font-bold tabular-nums text-[var(--ink)]">
                      {formatRupees(item.unit_price * item.quantity)}
                    </span>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        {/* Right sticky column: Receipt & actions */}
        <aside className="space-y-4 lg:sticky lg:top-20">
          <div
            className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            <div className="flex items-center justify-between border-b border-[var(--line)] bg-[var(--surface-warm)]/60 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <ReceiptText className="h-4 w-4 text-[var(--ink-muted)]" />
                <h2 className="text-sm font-bold text-[var(--ink)]">
                  Bill summary
                </h2>
              </div>
              <span className="rounded-full bg-[var(--surface)] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                Pay on delivery
              </span>
            </div>

            <div className="space-y-4 p-5">
              <div className="space-y-2 text-[13px]">
                <div className="flex items-center justify-between text-[var(--ink-muted)]">
                  <span>Item total</span>
                  <span className="font-mono tabular-nums text-[var(--ink)]">
                    {formatRupees(order.bill.subtotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[var(--ink-muted)]">
                  <span>Delivery charge</span>
                  <span className="font-mono tabular-nums text-[var(--ink)]">
                    {formatRupees(order.bill.delivery_charge)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[var(--ink-muted)]">
                  <span>Food GST (5%)</span>
                  <span className="font-mono tabular-nums text-[var(--ink)]">
                    {formatRupees(order.bill.tax)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-dashed border-[var(--line)] pt-3">
                  <span className="text-sm font-bold text-[var(--ink)]">
                    Total payable
                  </span>
                  <span className="font-mono text-lg font-extrabold tabular-nums text-[var(--ink)]">
                    {formatRupees(order.bill.total)}
                  </span>
                </div>
              </div>

              {order.address_text && (
                <div className="flex items-start gap-2.5 rounded-xl bg-[var(--surface-warm)]/65 p-3 text-xs text-[var(--ink-muted)]">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--brand-cta)]" />
                  <div>
                    <p className="font-semibold text-[var(--ink)]">
                      Delivery address
                    </p>
                    <p className="mt-0.5 leading-snug">{order.address_text}</p>
                  </div>
                </div>
              )}

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={reordering}
                  onClick={() => void handleOrderAgain()}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand)] text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] disabled:opacity-50"
                >
                  <RotateCcw className="h-4 w-4" />
                  {reordering ? "Adding to cart..." : "Order again"}
                </button>

                {order.can_cancel ? (
                  <button
                    type="button"
                    onClick={() => setCancelOpen(true)}
                    className="flex h-10 w-full items-center justify-center rounded-xl border border-[var(--error)]/30 bg-[var(--error-tint)]/50 text-sm font-semibold text-[var(--error)] transition-colors hover:bg-[var(--error-tint)]"
                  >
                    Cancel order
                  </button>
                ) : (
                  order.status === "OUT_FOR_DELIVERY" && (
                    <p className="text-center text-xs text-[var(--ink-muted)]">
                      Already on its way — can&apos;t be cancelled now.
                    </p>
                  )
                )}
              </div>
            </div>
          </div>
        </aside>
      </div>

      <Modal
        open={cancelOpen}
        title="Cancel this order?"
        onClose={() => setCancelOpen(false)}
      >
        <p className="text-sm text-[var(--ink-muted)]">
          This cannot be undone. We can cancel only before the order is out for
          delivery.
        </p>
        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => setCancelOpen(false)}
            className="h-11 rounded-xl border border-[var(--line)] px-4 text-sm font-semibold text-[var(--ink)]"
          >
            Keep order
          </button>
          <button
            type="button"
            disabled={cancelling}
            onClick={() => void handleCancel()}
            className="h-11 rounded-xl bg-[var(--error)] px-4 text-sm font-semibold text-white disabled:opacity-50"
          >
            {cancelling ? "Cancelling..." : "Yes, cancel order"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
