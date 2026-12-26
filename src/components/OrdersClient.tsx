"use client";

import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  RotateCcw,
  Search,
  ShoppingBag,
  Timer,
  XCircle,
} from "lucide-react";
import { useCart } from "./CartContext";
import { EmptyState } from "./primitives";
import { useToast } from "./ToastProvider";
import type { ApiOrder } from "./types";
import { getDishImage } from "@/lib/food-images";
import {
  formatDate,
  formatMinutes,
  formatOrderStatus,
  formatRupees,
  formatTime,
} from "@/lib/format";
import { cn } from "@/lib/utils";

export function OrdersClient({
  initialOrders,
}: {
  initialOrders?: ApiOrder[];
}) {
  const router = useRouter();
  const { refreshCart } = useCart();
  const { showToast } = useToast();

  const initialHasActive = (initialOrders ?? []).some(
    (o) => o.status !== "DELIVERED" && o.status !== "CANCELLED",
  );
  const [orders, setOrders] = useState<ApiOrder[]>(initialOrders ?? []);
  const [tab, setTab] = useState<"active" | "past">(
    initialHasActive ? "active" : "past",
  );
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(!initialOrders);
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

  React.useEffect(() => {
    if (initialOrders) return;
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
  }, [initialOrders]);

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

  const active = useMemo(
    () =>
      orders.filter(
        (o) => o.status !== "DELIVERED" && o.status !== "CANCELLED",
      ),
    [orders],
  );
  const past = useMemo(
    () =>
      orders.filter(
        (o) => o.status === "DELIVERED" || o.status === "CANCELLED",
      ),
    [orders],
  );

  const deliveredCount = useMemo(
    () => orders.filter((o) => o.status === "DELIVERED").length,
    [orders],
  );

  const list = useMemo(() => {
    const base = tab === "active" ? active : past;
    const q = search.trim().toLowerCase();
    if (!q) return base;
    return base.filter(
      (o) =>
        o.restaurant_name.toLowerCase().includes(q) ||
        o.display_number.toLowerCase().includes(q) ||
        o.items.some((i) => i.dish_name.toLowerCase().includes(q)),
    );
  }, [tab, active, past, search]);

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-8 pt-3 sm:pt-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            href="/home"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)] transition-colors hover:text-[var(--brand-cta)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to home
          </Link>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--ink)] sm:text-3xl">
            Your orders
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Track live deliveries or reorder favourites in one tap.
          </p>
        </div>
        {orders.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1.5 text-[var(--ink)]">
              <ShoppingBag className="h-3.5 w-3.5 text-[var(--brand-cta)]" />
              {orders.length} total
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--success-tint)] px-3 py-1.5 text-[var(--success)]">
              <Check className="h-3.5 w-3.5 stroke-[2.5]" />
              {deliveredCount} delivered
            </span>
          </div>
        )}
      </div>

      {/* Tabs + Search bar */}
      <div className="flex flex-col gap-3 border-b border-[var(--line)] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex w-fit items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface)] p-1">
          {(["active", "past"] as const).map((t) => {
            const count = t === "active" ? active.length : past.length;
            const selected = tab === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={cn(
                  "inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-all",
                  selected
                    ? "bg-[var(--ink)] text-white shadow-sm"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]",
                )}
              >
                <span>{t === "active" ? "Active" : "Past"}</span>
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 font-mono text-[11px] tabular-nums leading-none",
                    selected
                      ? "bg-white/20 text-white"
                      : "bg-[var(--surface-warm)] text-[var(--ink-muted)]",
                  )}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {orders.length > 3 && (
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search restaurant or dish..."
              className="h-10 w-full rounded-full border border-[var(--line)] bg-[var(--surface)] pl-9 pr-3.5 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:border-[var(--brand)] focus:outline-none"
            />
          </div>
        )}
      </div>

      {loading ? (
        <div className="space-y-4">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="animate-skeleton h-32 rounded-2xl bg-[var(--blocked-tint)]"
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
            search.trim()
              ? "No matching orders"
              : tab === "active"
                ? "No active orders right now"
                : "No past orders yet"
          }
          actionLabel={search.trim() ? "Clear search" : "Browse restaurants"}
          onAction={search.trim() ? () => setSearch("") : undefined}
          actionHref={search.trim() ? undefined : "/home"}
        />
      ) : (
        <div className="space-y-4">
          {list.map((order) => {
            const isDelivered = order.status === "DELIVERED";
            const isCancelled = order.status === "CANCELLED";
            const isActive = !isDelivered && !isCancelled;
            const firstItem = order.items[0];
            const imgSrc = getDishImage(
              firstItem?.dish_name ?? order.restaurant_name,
              firstItem?.dish_id ?? order.restaurant_id,
            );
            const itemSummary = order.items
              .slice(0, 2)
              .map((i) => `${i.quantity}× ${i.dish_name}`)
              .join(", ");
            const extraCount = Math.max(0, order.items.length - 2);
            const deliveredEv = order.history.find(
              (h) => h.status === "DELIVERED",
            );

            return (
              <article
                key={order.id}
                className="group overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] transition-all duration-200 hover:border-[var(--brand)]/35 hover:shadow-[var(--shadow-float)]"
                style={{ boxShadow: "var(--shadow-card)" }}
              >
                <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-stretch">
                  {/* Food thumbnail */}
                  <Link
                    href={`/orders/${order.id}`}
                    className="relative h-36 w-full shrink-0 overflow-hidden rounded-xl bg-[var(--surface-warm)] sm:h-28 sm:w-28"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imgSrc}
                      alt={firstItem?.dish_name ?? order.restaurant_name}
                      loading="lazy"
                      className={cn(
                        "h-full w-full object-cover transition-transform duration-300 group-hover:scale-105",
                        isCancelled && "grayscale opacity-80",
                      )}
                    />
                  </Link>

                  {/* Order body */}
                  <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
                    <div className="flex items-start justify-between gap-3">
                      <Link
                        href={`/orders/${order.id}`}
                        className="min-w-0 flex-1"
                      >
                        <h2 className="truncate text-lg font-bold text-[var(--ink)] transition-colors group-hover:text-[var(--brand-cta)]">
                          {order.restaurant_name}
                        </h2>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-[var(--ink-muted)]">
                          <span className="font-mono font-medium text-[var(--ink)]">
                            {order.display_number}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{formatDate(order.placed_at)}</span>
                          {isDelivered && deliveredEv && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{formatTime(deliveredEv.at)}</span>
                            </>
                          )}
                          {isActive && order.minutes_remaining > 0 && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 font-semibold text-[var(--brand-cta)]">
                                <Timer className="h-3 w-3 shrink-0" />
                                {formatMinutes(order.minutes_remaining)}
                              </span>
                            </>
                          )}
                        </p>
                      </Link>

                      <span
                        className={cn(
                          "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
                          isDelivered &&
                            "bg-[var(--success-tint)] text-[var(--success)]",
                          isCancelled &&
                            "bg-[var(--error-tint)] text-[var(--error)]",
                          isActive &&
                            "bg-[var(--brand-tint)] text-[var(--brand-cta)]",
                        )}
                      >
                        {isDelivered ? (
                          <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                        ) : isCancelled ? (
                          <XCircle className="h-3.5 w-3.5" />
                        ) : (
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[var(--brand)]" />
                        )}
                        {formatOrderStatus(order.status)}
                      </span>
                    </div>

                    <p className="truncate text-sm text-[var(--ink)]">
                      {itemSummary}
                      {extraCount > 0 && (
                        <span className="ml-1 text-xs font-medium text-[var(--ink-muted)]">
                          +{extraCount} more
                        </span>
                      )}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-dashed border-[var(--line)] pt-3">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-base font-bold tabular-nums text-[var(--ink)]">
                          {formatRupees(order.bill.total)}
                        </span>
                        <span className="rounded-full bg-[var(--surface-warm)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                          Pay on delivery
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={reorderingId === order.id}
                          onClick={() => void handleOrderAgain(order)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[var(--brand)] px-3.5 text-xs font-semibold text-[var(--brand-cta)] transition-colors hover:bg-[var(--brand-tint)] disabled:opacity-50"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          {reorderingId === order.id
                            ? "Adding..."
                            : "Order again"}
                        </button>
                        <Link
                          href={`/orders/${order.id}`}
                          className="inline-flex h-9 items-center gap-1 rounded-xl bg-[var(--surface-warm)] px-3.5 text-xs font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--line)]"
                        >
                          {isActive ? "Track" : "Details"}
                          <ChevronRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
