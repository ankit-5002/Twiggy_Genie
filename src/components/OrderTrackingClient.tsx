"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Timer } from "lucide-react";
import { useCart } from "./CartContext";
import { BillSummary, Modal, StatusTimeline } from "./primitives";
import { useToast } from "./ToastProvider";
import type { ApiOrder } from "./types";
import {
  formatMinutes,
  formatOrderStatus,
  formatRupees,
  formatTime,
} from "@/lib/format";

export function OrderTrackingClient({
  initialOrder,
}: {
  initialOrder: ApiOrder;
}) {
  const router = useRouter();
  const { refreshCart, refreshActiveOrder } = useCart();
  const { showToast } = useToast();

  const [order, setOrder] = useState<ApiOrder>(initialOrder);
  const [reconnecting, setReconnecting] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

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
    if (added > 0) router.push("/cart");
    else showToast("Nothing could be added.", "error");
  }

  const deliveredEvent = order.history.find((h) => h.status === "DELIVERED");

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        href="/orders"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--ink-muted)] hover:text-[var(--brand)]"
      >
        <ArrowLeft className="h-4 w-4" />
        All orders
      </Link>

      <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="font-mono text-xs text-[var(--ink-muted)]">
              {order.display_number} · {order.restaurant_name}
            </p>
            <h1 className="mt-1 text-2xl font-bold text-[var(--ink)]">
              {order.status === "DELIVERED"
                ? "Order delivered"
                : order.status === "CANCELLED"
                  ? "Order cancelled"
                  : `${formatOrderStatus(order.status)}`}
            </h1>
            {order.status === "DELIVERED" && deliveredEvent ? (
              <p className="mt-1 text-sm text-[var(--ink-muted)]">
                Delivered at {formatTime(deliveredEvent.at)}
              </p>
            ) : order.status !== "CANCELLED" && order.minutes_remaining > 0 ? (
              <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-[var(--ink-muted)]">
                <Timer className="h-4 w-4 shrink-0" />
                <span>Arriving in about {formatMinutes(order.minutes_remaining)}</span>
              </p>
            ) : null}
          </div>
          {reconnecting &&
            order.status !== "DELIVERED" &&
            order.status !== "CANCELLED" && (
              <span className="rounded-full bg-[var(--warning-tint)] px-3 py-1 text-xs font-medium text-[var(--warning)]">
                Reconnecting...
              </span>
            )}
        </div>

        <div className="mt-6">
          <StatusTimeline status={order.status} history={order.history} />
        </div>
      </section>

      <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5">
        <h2 className="text-base font-semibold text-[var(--ink)]">Items</h2>
        <ul className="mt-3 divide-y divide-[var(--line)] text-sm">
          {order.items.map((item) => (
            <li key={item.dish_id} className="flex justify-between py-2">
              <span>
                {item.quantity} × {item.dish_name}
              </span>
              <span className="tabular-nums font-medium">
                {formatRupees(item.unit_price * item.quantity)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <BillSummary
        subtotal={order.bill.subtotal}
        deliveryCharge={order.bill.delivery_charge}
        tax={order.bill.tax}
        total={order.bill.total}
      />

      {order.address_text && (
        <p className="text-sm text-[var(--ink-muted)]">
          Delivery address:{" "}
          <strong className="font-medium text-[var(--ink)]">
            {order.address_text}
          </strong>
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => void handleOrderAgain()}
          className="inline-flex h-11 items-center rounded-[10px] border border-[var(--brand)] px-5 text-sm font-semibold text-[var(--brand)] hover:bg-[var(--brand-tint)]"
        >
          Order again
        </button>

        {order.can_cancel ? (
          <button
            type="button"
            onClick={() => setCancelOpen(true)}
            className="inline-flex h-11 items-center px-3 text-sm font-semibold text-[var(--error)] hover:underline"
          >
            Cancel order
          </button>
        ) : (
          order.status === "OUT_FOR_DELIVERY" && (
            <p className="text-xs text-[var(--ink-muted)]">
              This order is already on its way and can&apos;t be cancelled.
            </p>
          )
        )}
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
            className="h-11 rounded-[10px] border border-[var(--line)] px-4 text-sm font-semibold text-[var(--ink)]"
          >
            Keep order
          </button>
          <button
            type="button"
            disabled={cancelling}
            onClick={() => void handleCancel()}
            className="h-11 rounded-[10px] bg-[var(--error)] px-4 text-sm font-semibold text-white disabled:opacity-50"
          >
            {cancelling ? "Cancelling..." : "Yes, cancel order"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
