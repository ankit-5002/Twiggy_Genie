"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, MapPin, ShieldCheck, Timer } from "lucide-react";
import { useCart } from "./CartContext";
import { BillSummary, EmptyState, Modal } from "./primitives";
import type { ApiOrder, ApiPreviewResponse } from "./types";
import { formatMinutes, formatRupees } from "@/lib/format";

export function CheckoutClient({
  allergens,
}: {
  allergens: string[];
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
      <div className="mx-auto max-w-xl space-y-4">
        <div className="animate-skeleton h-8 w-40 rounded bg-[var(--blocked-tint)]" />
        <div className="animate-skeleton h-40 w-full rounded-2xl bg-[var(--blocked-tint)]" />
        <div className="animate-skeleton h-32 w-full rounded-2xl bg-[var(--blocked-tint)]" />
      </div>
    );
  }

  if (!preview) {
    return (
      <div className="mx-auto max-w-xl">
        <h1 className="mb-4 text-2xl font-bold text-[var(--ink)]">Checkout</h1>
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

  return (
    <div className="mx-auto max-w-xl space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-[var(--ink)]">Checkout</h1>
        <Link
          href="/cart"
          className="text-sm font-medium text-[var(--brand)] hover:underline"
        >
          Back to cart
        </Link>
      </div>

      {/* Delivery address (read-only) */}
      <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand)]" />
            <div>
              <p className="text-xs font-medium text-[var(--ink-muted)]">
                Delivery address (from your profile)
              </p>
              <p className="mt-0.5 text-sm font-semibold text-[var(--ink)]">
                {preview.delivery_address}
              </p>
            </div>
          </div>
          <Link
            href="/profile"
            className="shrink-0 text-xs font-semibold text-[var(--brand)] hover:underline"
          >
            Edit
          </Link>
        </div>
      </section>

      {/* Order Summary */}
      <section className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            {preview.restaurant.name}
          </h2>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--ink-muted)]">
            <Timer className="h-3.5 w-3.5 shrink-0" />
            {formatMinutes(preview.eta_minutes)}
          </span>
        </div>

        <ul className="mt-3 divide-y divide-[var(--line)] text-sm">
          {preview.lines.map((line) => (
            <li
              key={line.dish_id}
              className="flex justify-between py-2 text-[var(--ink)]"
            >
              <span>
                {line.quantity} × {line.dish_name}
              </span>
              <span className="tabular-nums font-medium">
                {formatRupees(line.unit_price * line.quantity)}
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-3 flex items-center gap-2 rounded-xl bg-[var(--surface-warm)] px-3 py-2 text-xs text-[var(--ink-muted)]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--success)]" />
          <span>
            {allergens.length > 0
              ? `Checked against your allergens: ${allergens.join(", ")}`
              : "Checked against your diet preferences"}
          </span>
        </div>
      </section>

      {preview.warnings.length > 0 && (
        <div className="space-y-1.5 rounded-2xl bg-[var(--warning-tint)] p-4 text-sm text-[var(--warning)]">
          {preview.warnings.map((w, i) => (
            <p key={i} className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{w}</span>
            </p>
          ))}
        </div>
      )}

      <BillSummary
        subtotal={preview.bill.subtotal}
        deliveryCharge={preview.bill.deliveryCharge}
        tax={preview.bill.tax}
        total={preview.bill.total}
      />

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-[var(--error-tint)] px-4 py-3 text-sm font-medium text-[var(--error)]"
        >
          {error}
        </p>
      )}

      {/* Confirmation Timer & Primary Action */}
      <div className="space-y-2.5">
        <p className="text-center text-xs font-medium text-[var(--ink-muted)] tabular-nums">
          {expired
            ? "Preview expired. Refresh to check your bill again."
            : `Please check your order. Confirm within ${mins}:${String(secs).padStart(2, "0")}.`}
        </p>

        {expired ? (
          <button
            type="button"
            onClick={() => void loadPreview()}
            className="flex h-12 w-full items-center justify-center rounded-[10px] bg-[var(--brand)] text-base font-semibold text-white hover:bg-[var(--brand-hover)]"
          >
            Refresh order
          </button>
        ) : (
          <button
            type="button"
            disabled={placing}
            onClick={() => void placeOrderRequest()}
            className="flex h-12 w-full items-center justify-center rounded-[10px] bg-[var(--brand)] text-base font-semibold text-white transition-colors hover:bg-[var(--brand-hover)] disabled:bg-[var(--brand-disabled)]"
          >
            {placing ? "Placing order..." : `Place order · ${formatRupees(preview.bill.total)}`}
          </button>
        )}
        <p className="text-center text-xs text-[var(--ink-muted)]">
          Mock payment: pay on delivery.
        </p>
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
        <p className="mt-3 rounded-xl bg-[var(--surface-warm)] px-3 py-2 text-sm font-semibold tabular-nums text-[var(--ink)]">
          Total payable: {formatRupees(ackModal?.total ?? 0)}
        </p>
        <div className="mt-5 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => setAckModal(null)}
            className="h-11 rounded-[10px] border border-[var(--line)] px-4 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--surface-warm)]"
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
            className="h-11 rounded-[10px] bg-[var(--brand)] px-4 text-sm font-semibold text-white hover:bg-[var(--brand-hover)] disabled:bg-[var(--brand-disabled)]"
          >
            {placing ? "Placing..." : "Yes, place it"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
