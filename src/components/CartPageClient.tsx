"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Plus,
  ReceiptText,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Timer,
  Trash2,
} from "lucide-react";
import { useCart } from "./CartContext";
import { QuantityStepper, VegMark } from "./primitives";
import { useToast } from "./ToastProvider";
import { getDishImage } from "@/lib/food-images";
import { formatMinutes, formatRupees } from "@/lib/format";
import { cn } from "@/lib/utils";

export function CartPageClient() {
  const router = useRouter();
  const { showToast } = useToast();
  const { cart, busyDishId, setQuantity } = useCart();
  const [startingGroup, setStartingGroup] = useState(false);

  async function handleInviteFriends() {
    if (startingGroup) return;
    setStartingGroup(true);
    try {
      const res = await fetch("/api/groups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ copy_from_cart: true }),
      });
      const data = (await res.json()) as {
        share_path?: string;
        error?: { message?: string };
      };
      if (!res.ok || !data.share_path) {
        showToast(
          data.error?.message ?? "Could not start a group order.",
          "error",
        );
        return;
      }
      router.push(data.share_path);
    } catch {
      showToast("Could not start a group order.", "error");
    } finally {
      setStartingGroup(false);
    }
  }

  if (!cart || cart.lines.length === 0) {
    return (
      <div className="mx-auto max-w-2xl py-6">
        <Link
          href="/home"
          className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-muted)] transition-colors hover:text-[var(--brand-cta)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to home
        </Link>
        <div
          className="flex flex-col items-center rounded-3xl border border-[var(--line)] bg-[var(--surface)] px-6 py-14 text-center"
          style={{ boxShadow: "var(--shadow-card)" }}
        >
          <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--brand-tint)] text-[var(--brand-cta)]">
            <ShoppingBag className="h-7 w-7" />
          </span>
          <h1 className="mt-5 text-2xl font-extrabold tracking-tight text-[var(--ink)]">
            Your cart is empty
          </h1>
          <p className="mt-2 max-w-sm text-sm text-[var(--ink-muted)]">
            Explore restaurants in your city or let Genie pick safe dishes that
            match your diet and budget.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/home"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[var(--brand)] px-6 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)]"
            >
              Browse restaurants
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/genie"
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-5 text-sm font-semibold text-[var(--ink)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand-cta)]"
            >
              <Sparkles className="h-4 w-4 text-[var(--brand-cta)]" />
              Ask Genie
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const itemCount = cart.lines.reduce((sum, l) => sum + l.quantity, 0);
  const hasBlocked = cart.lines.some((l) => !l.eligible);
  const closed = Boolean(cart.restaurant && !cart.restaurant.is_open);
  const budget = cart.bill.limitAmount;
  const overBudget = budget !== null && cart.bill.total > budget;
  const budgetPct =
    budget !== null && budget > 0
      ? Math.min(100, Math.round((cart.bill.total / budget) * 100))
      : 0;

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10 pt-3 sm:pt-5">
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
            Your cart
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            {itemCount} {itemCount === 1 ? "item" : "items"} ready from{" "}
            <span className="font-semibold text-[var(--ink)]">
              {cart.restaurant?.name ?? "restaurant"}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {cart.restaurant && (
            <Link
              href={`/restaurants/${cart.restaurant.id}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3.5 text-xs font-semibold text-[var(--ink)] transition-colors hover:border-[var(--brand)] hover:text-[var(--brand-cta)]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add more items
            </Link>
          )}
          <Link
            href="/genie"
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--brand-tint)] px-3.5 text-xs font-semibold text-[var(--brand-cta)] transition-colors hover:bg-[var(--brand)] hover:text-white"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Edit with Genie
          </Link>
        </div>
      </div>

      {/* 2-column layout */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_360px]">
        {/* Left: Restaurant & items */}
        <div className="space-y-4">
          {closed && (
            <div className="flex items-start gap-2.5 rounded-2xl bg-[var(--warning-tint)] p-4 text-sm font-medium text-[var(--warning)]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                This restaurant is currently closed. Remove these items or pick
                an open spot to checkout.
              </span>
            </div>
          )}

          <section
            className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            {cart.restaurant && (
              <div className="flex items-center justify-between gap-3 border-b border-[var(--line)] bg-[var(--surface-warm)]/65 px-5 py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-tint)] text-[var(--brand-cta)]">
                    <Store className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <Link
                      href={`/restaurants/${cart.restaurant.id}`}
                      className="block truncate text-base font-bold text-[var(--ink)] hover:text-[var(--brand-cta)]"
                    >
                      {cart.restaurant.name}
                    </Link>
                    <p className="text-xs text-[var(--ink-muted)]">
                      {cart.restaurant.city} · {itemCount}{" "}
                      {itemCount === 1 ? "item" : "items"}
                    </p>
                  </div>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 py-1 text-xs font-semibold tabular-nums text-[var(--ink)]">
                  <Timer className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
                  {formatMinutes(cart.eta_minutes)}
                </span>
              </div>
            )}

            <ul className="divide-y divide-[var(--line)] px-5">
              {cart.lines.map((line) => {
                const imgSrc = getDishImage(line.name, line.dish_id);
                const busy = busyDishId === line.dish_id;

                return (
                  <li
                    key={line.id}
                    className={cn(
                      "flex items-center justify-between gap-4 py-4",
                      !line.eligible &&
                        "-mx-5 bg-[var(--error-tint)]/75 px-5",
                    )}
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3.5">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={imgSrc}
                        alt={line.name}
                        className={cn(
                          "h-16 w-16 shrink-0 rounded-xl bg-[var(--surface-warm)] object-cover sm:h-20 sm:w-20",
                          !line.eligible && "grayscale opacity-75",
                        )}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start gap-2">
                          <span className="mt-1 shrink-0">
                            <VegMark type={line.veg_type} />
                          </span>
                          <p className="text-sm font-bold leading-snug text-[var(--ink)] sm:text-[15px]">
                            {line.name}
                          </p>
                        </div>
                        <p className="mt-1 font-mono text-xs tabular-nums text-[var(--ink-muted)]">
                          {formatRupees(line.unit_price)} each
                        </p>
                        {!line.eligible && (
                          <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[var(--surface)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--error)]">
                            {line.blocked_reasons.join(", ")}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <span className="font-mono text-sm font-bold tabular-nums text-[var(--ink)] sm:text-base">
                        {formatRupees(line.line_total)}
                      </span>
                      {!line.eligible ? (
                        <button
                          type="button"
                          onClick={() => void setQuantity(line.dish_id, 0)}
                          disabled={busy}
                          className="inline-flex h-8 items-center gap-1 rounded-lg bg-[var(--surface)] px-2.5 text-xs font-semibold text-[var(--error)] transition-colors hover:bg-[var(--error)] hover:text-white disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Remove
                        </button>
                      ) : (
                        <QuantityStepper
                          quantity={line.quantity}
                          disabled={busy}
                          itemName={line.name}
                          onDecrement={() =>
                            void setQuantity(line.dish_id, line.quantity - 1)
                          }
                          onIncrement={() =>
                            void setQuantity(line.dish_id, line.quantity + 1)
                          }
                        />
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Genie / Safety helper strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--surface-warm)]/65 px-5 py-3.5">
            <div className="flex items-center gap-2.5 text-xs text-[var(--ink-muted)]">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[var(--success)]" />
              <span>
                Your diet & allergen checks stay active on every item in your
                cart.
              </span>
            </div>
            <button
              type="button"
              disabled={startingGroup}
              onClick={() => void handleInviteFriends()}
              className="text-xs font-semibold text-[var(--brand-cta)] hover:underline disabled:opacity-50"
            >
              {startingGroup ? "Creating group..." : "Invite friends →"}
            </button>
          </div>
        </div>

        {/* Right sticky bill summary */}
        <aside className="lg:sticky lg:top-20">
          <div
            className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]"
            style={{ boxShadow: "var(--shadow-card)" }}
          >
            <div className="flex items-center justify-between border-b border-[var(--line)] bg-[var(--surface-warm)]/65 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <ReceiptText className="h-4 w-4 text-[var(--ink-muted)]" />
                <h2 className="text-sm font-bold text-[var(--ink)]">
                  Bill summary
                </h2>
              </div>
              <span className="rounded-full bg-[var(--surface)] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
                Estimated
              </span>
            </div>

            <div className="space-y-4 p-5">
              {budget !== null && (
                <div className="space-y-1.5 rounded-xl bg-[var(--surface-warm)]/65 p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--ink-muted)]">
                      Budget {formatRupees(budget)}
                    </span>
                    <span
                      className={cn(
                        "font-semibold tabular-nums",
                        overBudget
                          ? "text-[var(--warning)]"
                          : "text-[var(--success)]",
                      )}
                    >
                      {overBudget
                        ? `${formatRupees(cart.bill.overBy)} over`
                        : `${formatRupees(budget - cart.bill.total)} left`}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--line)]">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${budgetPct}%`,
                        backgroundColor: overBudget
                          ? "var(--warning)"
                          : "var(--success)",
                      }}
                    />
                  </div>
                </div>
              )}

              <div className="space-y-2 text-[13px]">
                <div className="flex items-center justify-between text-[var(--ink-muted)]">
                  <span>Item total</span>
                  <span className="font-mono tabular-nums text-[var(--ink)]">
                    {formatRupees(cart.bill.subtotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[var(--ink-muted)]">
                  <span>Delivery charge</span>
                  <span className="font-mono tabular-nums text-[var(--ink)]">
                    {formatRupees(cart.bill.deliveryCharge)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[var(--ink-muted)]">
                  <span>Food GST (5%)</span>
                  <span className="font-mono tabular-nums text-[var(--ink)]">
                    {formatRupees(cart.bill.tax)}
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-dashed border-[var(--line)] pt-3">
                  <span className="text-sm font-bold text-[var(--ink)]">
                    Total payable
                  </span>
                  <span className="font-mono text-lg font-extrabold tabular-nums text-[var(--ink)]">
                    {formatRupees(cart.bill.total)}
                  </span>
                </div>
              </div>

              <p className="text-center text-[11px] text-[var(--ink-muted)]">
                Pay on delivery · Exact total is confirmed on the next step.
              </p>

              {hasBlocked || closed ? (
                <button
                  type="button"
                  disabled
                  className="flex h-11 w-full cursor-not-allowed items-center justify-center rounded-xl bg-[var(--brand-disabled)] text-sm font-semibold text-[var(--ink-muted)]"
                >
                  Review order
                </button>
              ) : (
                <Link
                  href="/checkout"
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand)] text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)]"
                >
                  <span>Review order · {formatRupees(cart.bill.total)}</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
