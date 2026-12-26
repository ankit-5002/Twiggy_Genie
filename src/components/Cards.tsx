"use client";

import React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Lock,
  ShoppingBag,
  Star,
  Store,
  Timer,
} from "lucide-react";
import type { ApiCartResponse, ApiDishSummary, ApiRestaurantCard } from "./types";
import { formatMinutes, formatRupees } from "@/lib/format";
import { getCuisineImage, getDishImage } from "@/lib/food-images";
import {
  PriceCoin,
  QuantityStepper,
  SpiceDots,
  VegMark,
} from "./primitives";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/* RestaurantCard                                                             */
/* -------------------------------------------------------------------------- */

export function RestaurantCard({
  restaurant,
}: {
  restaurant: ApiRestaurantCard;
}) {
  return (
    <Link
      href={`/restaurants/${restaurant.id}`}
      className="group block overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] transition-shadow hover:shadow-[var(--shadow-float)]"
      style={{ boxShadow: "var(--shadow-card)" }}
    >
      <div className="relative aspect-video w-full overflow-hidden bg-[var(--surface-warm)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={getCuisineImage(restaurant.cuisine, restaurant.id)}
          alt={restaurant.name}
          className={cn(
            "h-full w-full object-cover transition-transform duration-200 group-hover:scale-105",
            !restaurant.is_open && "opacity-55 grayscale",
          )}
        />
        {!restaurant.is_open && (
          <span className="absolute left-3 top-3 rounded-full bg-[var(--warning-tint)] px-2.5 py-1 text-xs font-medium text-[var(--warning)]">
            Closed now
          </span>
        )}
      </div>
      <div className="p-4">
        <h3 className="truncate text-lg font-semibold text-[var(--ink)]">
          {restaurant.name}
        </h3>
        <p className="mt-0.5 truncate text-sm text-[var(--ink-muted)]">
          {restaurant.cuisine}
        </p>
        <div className="mt-2.5 flex items-center gap-3 text-sm text-[var(--ink-muted)]">
          <span className="inline-flex items-center gap-1 font-medium text-[var(--ink)]">
            <Star className="h-3.5 w-3.5 fill-[var(--egg)] text-[var(--egg)]" />
            {restaurant.rating.toFixed(1)}
          </span>
          <span aria-hidden="true">·</span>
          <PriceCoin band={restaurant.price_band} size="xs" />
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <Timer className="h-3.5 w-3.5 shrink-0" />
            {formatMinutes(restaurant.eta_minutes)}
          </span>
        </div>
      </div>
    </Link>
  );
}

/* -------------------------------------------------------------------------- */
/* DishRow                                                                    */
/* -------------------------------------------------------------------------- */

export function DishRow({
  dish,
  restaurantId,
  restaurantOpen = true,
  quantityInCart = 0,
  busy = false,
  onAdd,
  onUpdateQty,
}: {
  dish: ApiDishSummary;
  restaurantId: string;
  restaurantOpen?: boolean;
  quantityInCart?: number;
  busy?: boolean;
  onAdd: (dishId: string) => void;
  onUpdateQty: (dishId: string, quantity: number) => void;
}) {
  const blocked = dish.eligible === false;
  const reasons = dish.blocked_reasons ?? [];

  return (
    <div
      className={cn(
        "flex items-start justify-between gap-4 border-b border-[var(--line)] py-4 last:border-b-0",
        blocked && "rounded-xl bg-[var(--blocked-tint)] px-3 opacity-85",
      )}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <VegMark type={dish.veg_type} />
          <h4 className="truncate text-base font-semibold text-[var(--ink)]">
            {dish.base_name}
          </h4>
          {dish.variant && (
            <span className="shrink-0 rounded-full bg-[var(--surface-warm)] px-2 py-0.5 text-xs font-medium text-[var(--ink-muted)]">
              {dish.variant}
            </span>
          )}
        </div>

        <div className="mt-1.5 flex flex-wrap items-center gap-3 text-sm">
          <span className="font-semibold tabular-nums text-[var(--ink)]">
            {formatRupees(dish.price)}
          </span>
          <SpiceDots level={dish.spice_level} />
          <span className="inline-flex items-center gap-1 text-xs text-[var(--ink-muted)]">
            <Timer className="h-3.5 w-3.5 shrink-0" />
            {formatMinutes(dish.eta_minutes)}
          </span>
        </div>

        {blocked && reasons.length > 0 && (
          <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[var(--surface)] px-2.5 py-1 text-xs font-medium text-[var(--blocked)]">
            <Lock className="h-3 w-3 shrink-0" />
            <span>{reasons.join(", ")}</span>
          </div>
        )}
      </div>

      <div className="relative flex flex-col items-center">
        <div className="h-[88px] w-[88px] overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--surface-warm)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={getDishImage(dish.base_name, `${restaurantId}-${dish.id}`)}
            alt={dish.base_name}
            className={cn(
              "h-full w-full object-cover",
              (blocked || !restaurantOpen) && "opacity-50 grayscale",
            )}
          />
        </div>
        <div className="-mt-5">
          {blocked ? (
            <span className="inline-flex h-9 items-center gap-1 rounded-[10px] border border-[var(--line)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--blocked)]">
              <Lock className="h-3 w-3" />
              Blocked
            </span>
          ) : quantityInCart > 0 ? (
            <QuantityStepper
              quantity={quantityInCart}
              disabled={busy || !restaurantOpen}
              itemName={dish.name}
              onDecrement={() => onUpdateQty(dish.id, quantityInCart - 1)}
              onIncrement={() => onUpdateQty(dish.id, quantityInCart + 1)}
            />
          ) : (
            <button
              type="button"
              disabled={busy || !restaurantOpen}
              onClick={() => onAdd(dish.id)}
              aria-label={`Add ${dish.name} to cart`}
              className="inline-flex h-11 min-w-[84px] items-center justify-center rounded-[10px] border border-[var(--brand)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--brand)] transition-colors hover:bg-[var(--brand-tint)] disabled:cursor-not-allowed disabled:border-[var(--line)] disabled:text-[var(--ink-muted)]"
            >
              {busy ? "..." : "Add"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* CartPanel                                                                  */
/* -------------------------------------------------------------------------- */

export function CartPanel({
  cart,
  busyDishId,
  onUpdateQty,
  reviewHref = "/checkout",
  showHeading = true,
}: {
  cart: ApiCartResponse | null;
  busyDishId: string | null;
  onUpdateQty: (dishId: string, quantity: number) => void;
  reviewHref?: string;
  showHeading?: boolean;
}) {
  if (!cart || cart.lines.length === 0) {
    return (
      <div className="space-y-3">
        {showHeading && (
          <h2 className="text-base font-bold text-[var(--ink)]">Your cart</h2>
        )}
        <div
          className="flex flex-col items-center rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-5 py-8 text-center"
          style={{ boxShadow: "var(--shadow-card)" }}
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--surface-warm)] text-[var(--ink-muted)]">
            <ShoppingBag className="h-5 w-5" />
          </span>
          <p className="mt-3 text-sm font-bold text-[var(--ink)]">
            Your cart is empty
          </p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            Add something tasty to get started.
          </p>
          <Link
            href="/home"
            className="mt-4 inline-flex h-9 items-center rounded-xl bg-[var(--brand)] px-4 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-hover)]"
          >
            Browse restaurants
          </Link>
        </div>
      </div>
    );
  }

  const itemCount = cart.lines.reduce((sum, l) => sum + l.quantity, 0);
  const hasBlocked = cart.lines.some((l) => !l.eligible);
  const closed = cart.restaurant && !cart.restaurant.is_open;
  const budget = cart.bill.limitAmount;
  const overBudget = budget !== null && cart.bill.total > budget;
  const budgetPct =
    budget !== null && budget > 0
      ? Math.min(100, Math.round((cart.bill.total / budget) * 100))
      : 0;

  return (
    <div className="space-y-3">
      {showHeading && (
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-[var(--ink)]">Your cart</h2>
          <span className="rounded-full bg-[var(--surface-warm)] px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-[var(--ink-muted)]">
            {itemCount} {itemCount === 1 ? "item" : "items"}
          </span>
        </div>
      )}

      <div
        className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]"
        style={{ boxShadow: "var(--shadow-card)" }}
      >
        {/* Restaurant header band */}
        {cart.restaurant && (
          <div className="flex items-center justify-between gap-2.5 border-b border-[var(--line)] bg-[var(--surface-warm)]/65 px-3.5 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[var(--brand-tint)] text-[var(--brand-cta)]">
                <Store className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <Link
                  href={`/restaurants/${cart.restaurant.id}`}
                  className="block truncate text-sm font-bold leading-tight text-[var(--ink)] hover:text-[var(--brand-cta)]"
                >
                  {cart.restaurant.name}
                </Link>
                <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                  {itemCount} {itemCount === 1 ? "item" : "items"}
                </p>
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--surface)] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--ink)]">
              <Timer className="h-3 w-3 shrink-0 text-[var(--ink-muted)]" />
              {formatMinutes(cart.eta_minutes)}
            </span>
          </div>
        )}

        <div className="space-y-3 p-3.5">
          {closed && (
            <div className="flex items-start gap-2 rounded-xl bg-[var(--warning-tint)] p-2.5 text-xs font-medium text-[var(--warning)]">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>Closed now. Remove items or pick an open restaurant.</span>
            </div>
          )}

          {/* Items list */}
          <ul className="divide-y divide-[var(--line)]">
            {cart.lines.map((line) => {
              const imgSrc = getDishImage(line.name, line.dish_id);
              return (
                <li
                  key={line.id}
                  className={cn(
                    "py-2.5 first:pt-0 last:pb-0",
                    !line.eligible &&
                      "rounded-xl bg-[var(--error-tint)] px-2.5 py-2.5",
                  )}
                >
                  <div className="flex items-start gap-2.5">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imgSrc}
                      alt={line.name}
                      className={cn(
                        "h-11 w-11 shrink-0 rounded-lg bg-[var(--surface-warm)] object-cover",
                        !line.eligible && "grayscale opacity-75",
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-start gap-1.5">
                          <span className="mt-0.5 shrink-0">
                            <VegMark type={line.veg_type} />
                          </span>
                          <span className="line-clamp-2 text-[13px] font-semibold leading-snug text-[var(--ink)]">
                            {line.name}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono text-[13px] font-bold tabular-nums text-[var(--ink)]">
                          {formatRupees(line.line_total)}
                        </span>
                      </div>

                      {!line.eligible ? (
                        <div className="mt-1.5 flex items-center justify-between gap-2">
                          <p className="text-[11px] font-medium text-[var(--error)]">
                            {line.blocked_reasons.join(", ")}
                          </p>
                          <button
                            type="button"
                            onClick={() => onUpdateQty(line.dish_id, 0)}
                            disabled={busyDishId === line.dish_id}
                            className="shrink-0 text-[11px] font-semibold text-[var(--error)] underline"
                          >
                            Remove
                          </button>
                        </div>
                      ) : (
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] tabular-nums text-[var(--ink-muted)]">
                            {formatRupees(line.unit_price)} each
                          </span>
                          <QuantityStepper
                            quantity={line.quantity}
                            disabled={busyDishId === line.dish_id}
                            itemName={line.name}
                            onDecrement={() =>
                              onUpdateQty(line.dish_id, line.quantity - 1)
                            }
                            onIncrement={() =>
                              onUpdateQty(line.dish_id, line.quantity + 1)
                            }
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {/* Budget meter */}
          {budget !== null && (
            <div className="space-y-1.5 rounded-xl bg-[var(--surface-warm)]/65 p-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-medium text-[var(--ink-muted)]">
                  Budget {formatRupees(budget)}
                </span>
                <span
                  className={cn(
                    "font-semibold tabular-nums",
                    overBudget ? "text-[var(--warning)]" : "text-[var(--success)]",
                  )}
                >
                  {overBudget
                    ? `${formatRupees(cart.bill.overBy)} over`
                    : `${formatRupees(budget - cart.bill.total)} left`}
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-[var(--line)]">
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

          {/* Inline dashed receipt breakdown */}
          <div className="space-y-1.5 border-t border-dashed border-[var(--line)] pt-3 text-xs">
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
            <div className="flex items-center justify-between border-t border-[var(--line)] pt-2">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-bold text-[var(--ink)]">
                  Total payable
                </span>
                <span className="rounded-full bg-[var(--surface-warm)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ink-muted)]">
                  Est.
                </span>
              </div>
              <span className="font-mono text-sm font-extrabold tabular-nums text-[var(--ink)]">
                {formatRupees(cart.bill.total)}
              </span>
            </div>
          </div>

          {/* CTA */}
          {hasBlocked || closed ? (
            <button
              type="button"
              disabled
              className="flex h-10 w-full cursor-not-allowed items-center justify-center rounded-xl bg-[var(--brand-disabled)] text-sm font-semibold text-[var(--ink-muted)]"
            >
              Review order
            </button>
          ) : (
            <Link
              href={reviewHref}
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--brand)] text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)]"
            >
              <span>Review order · {formatRupees(cart.bill.total)}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
