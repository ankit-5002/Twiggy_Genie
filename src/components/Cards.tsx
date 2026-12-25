"use client";

import React from "react";
import Link from "next/link";
import { Lock, Star, Timer, AlertTriangle } from "lucide-react";
import type { ApiCartResponse, ApiDishSummary, ApiRestaurantCard } from "./types";
import { formatMinutes, formatRupees } from "@/lib/format";
import { getCuisineImage, getDishImage } from "@/lib/food-images";
import {
  BillSummary,
  EmptyState,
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
          <h2 className="text-lg font-semibold text-[var(--ink)]">Your cart</h2>
        )}
        <EmptyState
          title="Your cart is empty"
          actionLabel="Browse restaurants"
          actionHref="/home"
        />
      </div>
    );
  }

  const hasBlocked = cart.lines.some((l) => !l.eligible);
  const closed = cart.restaurant && !cart.restaurant.is_open;
  const budget = cart.bill.limitAmount;
  const overBudget = budget !== null && cart.bill.total > budget;
  const budgetPct =
    budget !== null && budget > 0
      ? Math.min(100, Math.round((cart.bill.total / budget) * 100))
      : 0;

  return (
    <div className="space-y-4">
      {showHeading && (
        <h2 className="text-lg font-semibold text-[var(--ink)]">Your cart</h2>
      )}

      {cart.restaurant && (
        <div className="flex items-center justify-between gap-2 text-sm">
          <Link
            href={`/restaurants/${cart.restaurant.id}`}
            className="font-semibold text-[var(--ink)] hover:text-[var(--brand)]"
          >
            {cart.restaurant.name}
          </Link>
          <span className="inline-flex shrink-0 items-center gap-1 text-xs text-[var(--ink-muted)]">
            <Timer className="h-3.5 w-3.5 shrink-0" />
            {formatMinutes(cart.eta_minutes)}
          </span>
        </div>
      )}

      {closed && (
        <div className="flex items-start gap-2 rounded-xl bg-[var(--warning-tint)] p-3 text-xs font-medium text-[var(--warning)]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Closed now. Remove items or pick an open restaurant.</span>
        </div>
      )}

      <ul className="divide-y divide-[var(--line)] rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-3">
        {cart.lines.map((line) => (
          <li
            key={line.id}
            className={cn(
              "py-3",
              !line.eligible && "rounded-lg bg-[var(--error-tint)] px-2",
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <VegMark type={line.veg_type} />
                  <span className="truncate text-sm font-medium text-[var(--ink)]">
                    {line.name}
                  </span>
                </div>
                {!line.eligible && (
                  <p className="mt-1 text-xs font-medium text-[var(--error)]">
                    {line.blocked_reasons.join(", ")}
                  </p>
                )}
              </div>
              <span className="shrink-0 text-sm font-semibold tabular-nums text-[var(--ink)]">
                {formatRupees(line.line_total)}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-end">
              {!line.eligible ? (
                <button
                  type="button"
                  onClick={() => onUpdateQty(line.dish_id, 0)}
                  disabled={busyDishId === line.dish_id}
                  className="text-xs font-semibold text-[var(--error)] underline"
                >
                  Remove
                </button>
              ) : (
                <QuantityStepper
                  quantity={line.quantity}
                  disabled={busyDishId === line.dish_id}
                  itemName={line.name}
                  onDecrement={() => onUpdateQty(line.dish_id, line.quantity - 1)}
                  onIncrement={() => onUpdateQty(line.dish_id, line.quantity + 1)}
                />
              )}
            </div>
          </li>
        ))}
      </ul>

      {budget !== null && (
        <div className="space-y-1.5">
          <div className="flex justify-between text-xs text-[var(--ink-muted)]">
            <span>Budget {formatRupees(budget)}</span>
            <span className={cn(overBudget && "font-medium text-[var(--warning)]")}>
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
                backgroundColor: overBudget ? "var(--warning)" : "var(--success)",
              }}
            />
          </div>
        </div>
      )}

      <BillSummary
        subtotal={cart.bill.subtotal}
        deliveryCharge={cart.bill.deliveryCharge}
        tax={cart.bill.tax}
        total={cart.bill.total}
        estimated
      />

      {hasBlocked || closed ? (
        <button
          type="button"
          disabled
          className="flex h-11 w-full items-center justify-center rounded-[10px] bg-[var(--brand-disabled)] text-base font-semibold text-white"
        >
          Review order
        </button>
      ) : (
        <Link
          href={reviewHref}
          className="flex h-11 w-full items-center justify-center rounded-[10px] bg-[var(--brand)] text-base font-semibold text-white transition-colors hover:bg-[var(--brand-hover)]"
        >
          Review order
        </Link>
      )}
    </div>
  );
}
