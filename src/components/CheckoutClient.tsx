"use client";

import React, { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  Clock,
  Lock,
  MapPin,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  Store,
  Timer,
} from "lucide-react";
import { useCart } from "./CartContext";
import { EmptyState, Modal } from "./primitives";
import type { ApiOrder, ApiPreviewResponse } from "./types";
import type { DeliveryRouteInfo } from "@/services/catalogue";
import { getDishImage } from "@/lib/food-images";
import { formatMinutes, formatRupees } from "@/lib/format";
import { cn } from "@/lib/utils";

const RouteMap = dynamic(() => import("./RouteMap"), {
  ssr: false,
  loading: () => (
    <div className="animate-skeleton h-[180px] w-full rounded-xl bg-[var(--surface-warm)]" />
  ),
});

export function CheckoutClient({
  allergens,
  routeInfo,
}: {
  allergens: string[];
  routeInfo?: DeliveryRouteInfo | null;
}) {
  const router = useRouter();
  const { refreshCart, refreshActiveOrder } = useCart();

  const [preview, setPreview] = useState<ApiPreviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number>(600);

  const [ackModal, setAckModal] = useState<{
    code: "HIGH_VALUE_ACK_REQUIRED" | "OVER_LIMIT_ACK_REQUIRED";
    ackId: string;
    message: string;
    total: number;
    limitAmount: number | null;
  } | null>(null);

  const loadPreview = useCallback(async () => {
    setLoading(true);
    setError(null);
    setAckModal(null);
    try {
      const res = await fetch("/api/orders/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = (await res.json()) as ApiPreviewResponse & {
        error?: { code: string; message: string };
      };
      if (!res.ok) {
        setPreview(null);
        setError(
          json.error?.message ?? "Could not prepare your order. Go back to the cart.",
        );
        return;
      }
      setPreview(json);
      const diff = Math.max(
        0,
        Math.floor((Date.parse(json.expires_at) - Date.now()) / 1000),
      );
      setSecondsLeft(diff);
    } catch {
      setError("No connection. Could not prepare your order.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      try {
        const res = await fetch("/api/orders/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        });
        const json = (await res.json()) as ApiPreviewResponse & {
          error?: { code: string; message: string };
        };
        if (cancelled) return;
        if (!res.ok) {
          setPreview(null);
          setError(
            json.error?.message ?? "Could not prepare your order. Go back to the cart.",
          );
          return;
        }
        setPreview(json);
        const diff = Math.max(
          0,
          Math.floor((Date.parse(json.expires_at) - Date.now()) / 1000),
        );
        setSecondsLeft(diff);
      } catch {
        if (!cancelled) setError("No connection. Could not prepare your order.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!preview) return;
    const t = window.setInterval(() => {
      const diff = Math.max(
        0,
        Math.floor((Date.parse(preview.expires_at) - Date.now()) / 1000),
      );
      setSecondsLeft(diff);
    }, 1000);
    return () => window.clearInterval(t);
  }, [preview]);

  async function placeOrderRequest(acknowledgementId?: string) {
    if (!preview) return;
    setPlacing(true);
    setError(null);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirmation_id: preview.confirmation_id,
          ...(acknowledgementId ? { acknowledgement_id: acknowledgementId } : {}),
        }),
      });
      const json = (await res.json()) as ApiOrder & {
        error?: {
          code: string;
          message: string;
          details?: {
            acknowledgement_id?: string;
            order_id?: string;
            total?: number;
            limit_amount?: number | null;
          };
        };
      };

      if (!res.ok) {
        const code = json.error?.code;
        if (
          code === "HIGH_VALUE_ACK_REQUIRED" ||
          code === "OVER_LIMIT_ACK_REQUIRED"
        ) {
          setAckModal({
            code,
            ackId: json.error?.details?.acknowledgement_id ?? "",
            message: json.error?.message ?? "",
            total: json.error?.details?.total ?? preview.bill.total,
            limitAmount: json.error?.details?.limit_amount ?? null,
          });
          return;
        }
        if (code === "CONFIRMATION_USED" && json.error?.details?.order_id) {
          await refreshCart();
          router.push(`/orders/${json.error.details.order_id}`);
          return;
        }
        if (code === "CONFIRMATION_EXPIRED") {
          setSecondsLeft(0);
          setError("This order preview timed out.");
          return;
        }
        setError(json.error?.message ?? "Could not place your order. Try again.");
        return;
      }

      setAckModal(null);
      await Promise.all([refreshCart(), refreshActiveOrder()]);
      router.push(`/orders/${json.id}`);
    } catch {
      setError("No connection. Your order was not placed.");
    } finally {
      setPlacing(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-6 pb-10 pt-3 sm:pt-5">
        <div className="animate-skeleton h-9 w-44 rounded-xl bg-[var(--blocked-tint)]" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
          <div className="space-y-4">
            <div className="animate-skeleton h-24 rounded-2xl bg-[var(--blocked-tint)]" />
            <div className="animate-skeleton h-56 rounded-2xl bg-[var(--blocked-tint)]" />
            <div className="animate-skeleton h-20 rounded-2xl bg-[var(--blocked-tint)]" />
          </div>
          <div className="animate-skeleton h-72 rounded-2xl bg-[var(--blocked-tint)]" />
        </div>
      </div>
    );
  }

  if (!preview) {
    return (
      <div className="mx-auto max-w-2xl py-8">
        <h1 className="mb-4 text-2xl font-extrabold tracking-tight text-[var(--ink)]">
          Checkout
        </h1>
        <EmptyState
          title={error ?? "Your cart is empty"}
          actionLabel="Back to cart"
          actionHref="/cart"
        />
      </div>
    );
  }

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const expired = secondsLeft <= 0;
  const expiringSoon = !expired && secondsLeft <= 60;
  const itemCount = preview.lines.reduce((sum, l) => sum + l.quantity, 0);

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10 pt-3 sm:pt-5">
      {/* Top breadcrumb + heading + countdown pill */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            href="/cart"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)] transition-colors hover:text-[var(--brand-cta)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to cart
          </Link>
          <h1 className="text-2xl font-extrabold tracking-tight text-[var(--ink)] sm:text-3xl">
            Checkout
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Double-check your items, address, and final bill before placing.
          </p>
        </div>

        <span
          className={cn(
            "inline-flex w-fit items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono text-xs font-semibold tabular-nums",
            expired
              ? "bg-[var(--error-tint)] text-[var(--error)]"
              : expiringSoon
                ? "bg-[var(--warning-tint)] text-[var(--warning)]"
                : "border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)]",
          )}
        >
          <Clock className="h-3.5 w-3.5 shrink-0" />
          {expired
            ? "Preview expired"
            : `Price locked · ${mins}:${String(secs).padStart(2, "0")}`}
        </span>
      </div>

      {/* Main 2-column layout */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_360px]">
        {/* Left column */}
        <div className="space-y-4">
          {/* Delivery address (read-only from profile) */}
          <section
            className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-5"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-tint)] text-[var(--brand-cta)]">
                  <MapPin className="h-5 w-5" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                    Delivering to
                  </p>
                  <p className="mt-0.5 text-sm font-bold text-[var(--ink)] sm:text-[15px]">
                    {preview.delivery_address}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--ink-muted)]">
                    Saved profile address
                  </p>
                </div>
              </div>
              <Link
                href="/profile"
                className="inline-flex h-8 shrink-0 items-center rounded-lg border border-[var(--line)] px-3 text-xs font-semibold text-[var(--ink)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand-cta)]"
              >
                Edit
              </Link>
            </div>

            {routeInfo && (
              <div className="mt-4 space-y-2">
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
                  className="h-[170px]"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                  <span>
                    <strong className="font-mono font-semibold text-[var(--ink)]">
                      {routeInfo.distanceKm.toFixed(1)} km
                    </strong>{" "}
                    from {routeInfo.restaurantName}
                  </span>
                  <span className="font-mono tabular-nums">
                    Prep {routeInfo.prepMinutes}m + Delivery{" "}
                    {routeInfo.travelMinutes + routeInfo.handoverMinutes}m ={" "}
                    <strong className="font-semibold text-[var(--ink)]">
                      {formatMinutes(preview.eta_minutes)}
                    </strong>
                  </span>
                </div>
              </div>
            )}
          </section>

          {/* Order items review */}
          <section
            className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            <div className="flex items-center justify-between gap-3 border-b border-[var(--line)] bg-[var(--surface-warm)]/65 px-5 py-3.5">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-tint)] text-[var(--brand-cta)]">
                  <Store className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-bold text-[var(--ink)] sm:text-base">
                    {preview.restaurant.name}
                  </h2>
                  <p className="text-xs text-[var(--ink-muted)]">
                    {itemCount} {itemCount === 1 ? "item" : "items"}
                  </p>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-xs font-semibold tabular-nums text-[var(--ink)]">
                <Timer className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
                {formatMinutes(preview.eta_minutes)}
              </span>
            </div>

            <ul className="divide-y divide-[var(--line)] px-5">
              {preview.lines.map((line) => {
                const imgSrc = getDishImage(line.dish_name, line.dish_id);
                return (
                  <li
                    key={`${line.dish_id}-${line.member_id ?? "solo"}`}
                    className="flex items-center justify-between gap-3.5 py-3.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={imgSrc}
                        alt={line.dish_name}
                        className="h-14 w-14 shrink-0 rounded-xl bg-[var(--surface-warm)] object-cover"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="inline-flex h-5 shrink-0 items-center rounded-md bg-[var(--surface-warm)] px-1.5 font-mono text-[11px] font-bold tabular-nums text-[var(--ink)]">
                            {line.quantity}×
                          </span>
                          <p className="truncate text-sm font-semibold text-[var(--ink)]">
                            {line.dish_name}
                          </p>
                        </div>
                        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[var(--ink-muted)]">
                          <span className="font-mono tabular-nums">
                            {formatRupees(line.unit_price)} each
                          </span>
                          {line.member_name && (
                            <span className="rounded-full bg-[var(--brand-tint)] px-2 py-0.5 text-[10px] font-semibold text-[var(--brand-cta)]">
                              {line.member_name}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>

                    <span className="shrink-0 font-mono text-sm font-bold tabular-nums text-[var(--ink)]">
                      {formatRupees(line.unit_price * line.quantity)}
                    </span>
                  </li>
                );
              })}
            </ul>

            <div className="flex items-center gap-2 border-t border-[var(--line)] bg-[var(--success-tint)]/55 px-5 py-3 text-xs font-medium text-[var(--success)]">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>
                {allergens.length > 0
                  ? `Safety verified against your diet & allergens (${allergens.join(", ")}).`
                  : "Safety verified against your saved diet preferences."}
              </span>
            </div>
          </section>

          {/* Payment method info */}
          <section
            className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-5 py-4"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface-warm)] text-[var(--ink)]">
                <Banknote className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-bold text-[var(--ink)]">
                  Pay on delivery
                </p>
                <p className="text-xs text-[var(--ink-muted)]">
                  Mock checkout — no card or online charge is made.
                </p>
              </div>
            </div>
            <span className="rounded-full bg-[var(--surface-warm)] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
              Default
            </span>
          </section>

          {preview.warnings.length > 0 && (
            <div className="space-y-2 rounded-2xl border border-[var(--warning)]/25 bg-[var(--warning-tint)] p-4 text-sm text-[var(--warning)]">
              {preview.warnings.map((w, i) => (
                <p key={i} className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{w}</span>
                </p>
              ))}
            </div>
          )}
        </div>

        {/* Right sticky column: Final bill & confirmation */}
        <aside className="lg:sticky lg:top-20">
          <div
            className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            <div className="flex items-center justify-between border-b border-[var(--line)] bg-[var(--surface-warm)]/65 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <ReceiptText className="h-4 w-4 text-[var(--ink-muted)]" />
                <h2 className="text-sm font-bold text-[var(--ink)]">
                  Final bill
                </h2>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-tint)] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--success)]">
                <Lock className="h-2.5 w-2.5" />
                Verified
              </span>
            </div>

            <div className="space-y-4 p-5">
              <div className="space-y-2 text-[13px]">
                <div className="flex items-center justify-between text-[var(--ink-muted)]">
                  <span>Item total</span>
                  <span className="font-mono tabular-nums text-[var(--ink)]">
                    {formatRupees(preview.bill.subtotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[var(--ink-muted)]">
                  <span>Delivery charge</span>
                  <span className="font-mono tabular-nums text-[var(--ink)]">
                    {formatRupees(preview.bill.deliveryCharge)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[var(--ink-muted)]">
                  <span>Food GST (5%)</span>
                  <span className="font-mono tabular-nums text-[var(--ink)]">
                    {formatRupees(preview.bill.tax)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-dashed border-[var(--line)] pt-3">
                  <span className="text-sm font-bold text-[var(--ink)]">
                    Total payable
                  </span>
                  <span className="font-mono text-lg font-extrabold tabular-nums text-[var(--ink)]">
                    {formatRupees(preview.bill.total)}
                  </span>
                </div>
              </div>

              {error && (
                <p
                  role="alert"
                  className="rounded-xl bg-[var(--error-tint)] px-3.5 py-2.5 text-xs font-medium text-[var(--error)]"
                >
                  {error}
                </p>
              )}

              <div className="space-y-2.5 pt-1">
                {expired ? (
                  <button
                    type="button"
                    onClick={() => void loadPreview()}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand)] text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)]"
                  >
                    <RefreshCw className="h-4 w-4" />
                    Refresh order preview
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={placing}
                    onClick={() => void placeOrderRequest()}
                    className="flex h-11 w-full items-center justify-center rounded-xl bg-[var(--brand)] text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] disabled:cursor-not-allowed disabled:bg-[var(--brand-disabled)] disabled:text-[var(--ink-muted)]"
                  >
                    {placing
                      ? "Placing order..."
                      : `Place order · ${formatRupees(preview.bill.total)}`}
                  </button>
                )}

                <p className="text-center text-[11px] leading-snug text-[var(--ink-muted)] tabular-nums">
                  {expired
                    ? "Preview expired. Refresh to lock a fresh bill before placing."
                    : `Confirmation valid for ${mins}:${String(secs).padStart(2, "0")}. Pay on delivery.`}
                </p>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Second Confirmation Modal (non-dismissible except two buttons) */}
      <Modal
        open={Boolean(ackModal)}
        title={
          ackModal?.code === "HIGH_VALUE_ACK_REQUIRED"
            ? "Please confirm this large order"
            : `This is over your limit of ${formatRupees(ackModal?.limitAmount ?? 0)}`
        }
        warning
        dismissible={false}
      >
        <p className="text-sm text-[var(--ink)]">{ackModal?.message}</p>
        <div className="mt-4 flex items-center justify-between rounded-xl bg-[var(--surface-warm)] px-4 py-3">
          <span className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
            Total payable
          </span>
          <span className="font-mono text-base font-extrabold tabular-nums text-[var(--ink)]">
            {formatRupees(ackModal?.total ?? 0)}
          </span>
        </div>
        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            onClick={() => setAckModal(null)}
            className="h-10 rounded-xl border border-[var(--line)] px-4 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--surface-warm)]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={placing}
            onClick={() => {
              if (ackModal?.ackId) {
                void placeOrderRequest(ackModal.ackId);
              }
            }}
            className="h-10 rounded-xl bg-[var(--brand)] px-5 text-sm font-semibold text-white hover:bg-[var(--brand-hover)] disabled:bg-[var(--brand-disabled)] disabled:text-[var(--ink-muted)]"
          >
            {placing ? "Placing..." : "Yes, place it"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
