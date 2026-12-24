"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCart } from "./CartContext";
import { EmptyState } from "./primitives";
import { useToast } from "./ToastProvider";
import type { ApiOrder } from "./types";
import {
  formatDate,
  formatOrderStatus,
  formatRupees,
} from "@/lib/format";
import { cn } from "@/lib/utils";

export function OrdersClient() {
  const router = useRouter();
  const { refreshCart } = useCart();
  const { showToast } = useToast();
  const [tab, setTab] = useState<"active" | "past">("active");
  const [orders, setOrders] = useState<ApiOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reorderingId, setReorderingId] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/orders", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed");
      const data = (await res.json()) as { orders: ApiOrder[] };
      setOrders(data.orders);
    } catch {
      setError("Could not load your orders.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const res = await fetch("/api/orders", { cache: "no-store" });
        if (!res.ok) throw new Error("Failed");
        const data = (await res.json()) as { orders: ApiOrder[] };
        if (!cancelled) setOrders(data.orders);
      } catch {
        if (!cancelled) setError("Could not load your orders.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleOrderAgain(order: ApiOrder) {
    setReorderingId(order.id);
    let added = 0;
    const skipped: string[] = [];
    for (const item of order.items) {
      try {
        const res = await fetch("/api/cart/items", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            dish_id: item.dish_id,
            quantity: item.quantity,
            replace_cart: added === 0,
          }),
        });
        if (res.ok) {
          added += 1;
        } else {
          skipped.push(item.dish_name);
        }
      } catch {
        skipped.push(item.dish_name);
      }
    }
    await refreshCart();
    setReorderingId(null);

    if (added === 0) {
      showToast("Nothing could be added.", "error");
      return;
    }
    if (skipped.length > 0) {
      showToast(`Skipped blocked items: ${skipped.join(", ")}`, "info");
    } else {
      showToast("Added previous order to cart", "success");
    }
    router.push("/cart");
  }

  const active = orders.filter(
    (o) => o.status !== "DELIVERED" && o.status !== "CANCELLED",
  );
  const past = orders.filter(
    (o) => o.status === "DELIVERED" || o.status === "CANCELLED",
  );
  const list = tab === "active" ? active : past;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <h1 className="text-2xl font-bold text-[var(--ink)]">Your orders</h1>

      <div className="flex gap-2 border-b border-[var(--line)] pb-2">
        {(["active", "past"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={cn(
              "inline-flex h-10 items-center rounded-full px-4 text-sm font-semibold transition-colors",
              tab === t
                ? "bg-[var(--brand-tint)] text-[var(--brand)]"
                : "text-[var(--ink-muted)] hover:bg-[var(--surface-warm)]",
            )}
          >
            {t === "active" ? `Active (${active.length})` : `Past (${past.length})`}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="space-y-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="animate-skeleton h-28 rounded-2xl bg-[var(--blocked-tint)]"
            />
          ))}
        </div>
      ) : error ? (
        <EmptyState
          title={error}
          actionLabel="Retry"
          onAction={() => void loadOrders()}
        />
      ) : list.length === 0 ? (
        <EmptyState
          title={
            tab === "active" ? "No active orders" : "No past orders yet"
          }
          actionLabel="Browse restaurants"
          actionHref="/home"
        />
      ) : (
        <div className="space-y-3">
          {list.map((order) => (
            <div
              key={order.id}
              className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4"
              style={{ boxShadow: "var(--shadow-card)" }}
            >
              <div className="flex items-start justify-between gap-3">
                <Link href={`/orders/${order.id}`} className="min-w-0 flex-1">
                  <h2 className="truncate text-base font-semibold text-[var(--ink)] hover:text-[var(--brand)]">
                    {order.restaurant_name}
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                    <span className="font-mono">{order.display_number}</span> ·{" "}
                    {formatDate(order.placed_at)}
                  </p>
                </Link>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-1 text-xs font-medium",
                    order.status === "DELIVERED" &&
                      "bg-[var(--success-tint)] text-[var(--success)]",
                    order.status === "CANCELLED" &&
                      "bg-[var(--error-tint)] text-[var(--error)]",
                    order.status !== "DELIVERED" &&
                      order.status !== "CANCELLED" &&
                      "bg-[var(--brand-tint)] text-[var(--brand)]",
                  )}
                >
                  {formatOrderStatus(order.status)}
                </span>
              </div>

              <p className="mt-2 truncate text-sm text-[var(--ink-muted)]">
                {order.items
                  .map((i) => `${i.quantity}× ${i.dish_name}`)
                  .join(", ")}
              </p>

              <div className="mt-3 flex items-center justify-between border-t border-[var(--line)] pt-3">
                <span className="text-sm font-bold tabular-nums text-[var(--ink)]">
                  {formatRupees(order.bill.total)}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={reorderingId === order.id}
                    onClick={() => void handleOrderAgain(order)}
                    className="inline-flex h-10 items-center rounded-[10px] border border-[var(--brand)] px-3.5 text-sm font-semibold text-[var(--brand)] hover:bg-[var(--brand-tint)] disabled:opacity-50"
                  >
                    {reorderingId === order.id ? "Adding..." : "Order again"}
                  </button>
                  <Link
                    href={`/orders/${order.id}`}
                    className="inline-flex h-10 items-center rounded-[10px] bg-[var(--surface-warm)] px-3.5 text-sm font-medium text-[var(--ink)] hover:bg-[var(--line)]"
                  >
                    View
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
