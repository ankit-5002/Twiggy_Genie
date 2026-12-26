"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import {
  Check,
  Flame,
  Minus,
  Plus,
  Trash2,
  UtensilsCrossed,
  X,
} from "lucide-react";
import type { OrderStatus, VegType } from "@/domain/constants";
import { formatOrderStatus, formatRupees, formatTime, getCoverColorVar } from "@/lib/format";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/* VegMark                                                                    */
/* -------------------------------------------------------------------------- */

export function VegMark({ type, className }: { type: VegType; className?: string }) {
  const colorVar =
    type === "veg"
      ? "var(--veg)"
      : type === "egg"
        ? "var(--egg)"
        : "var(--nonveg)";
  const label = type === "veg" ? "Veg" : type === "egg" ? "Egg" : "Non-veg";

  return (
    <span
      className={cn(
        "inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] border-[1.5px]",
        className,
      )}
      style={{ borderColor: colorVar }}
      title={label}
    >
      <span
        className="h-2 w-2 rounded-full"
        style={{ backgroundColor: colorVar }}
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* SpiceDots (red chilli icons for 1–5, Mild for 0)                           */
/* -------------------------------------------------------------------------- */

function ChilliIcon({ active }: { active: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn(
        "h-3.5 w-3.5 shrink-0 transition-colors",
        active ? "text-red-600" : "text-stone-300",
      )}
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M16.6 2.8a1 1 0 0 1 1.2-.2c1.1.6 1.8 1.6 2 2.8.1.5-.3 1-.8 1a1 1 0 0 1-1-.8c-.1-.5-.4-.9-.9-1.2a2.6 2.6 0 0 0-1.1 1.4l-.2.5c-.6-.2-1.2-.3-1.8-.2l.2-.7c.4-1.2 1.2-2.1 2.4-2.6Z" />
      <path d="M15.4 6.6c2.5.4 4.1 2.7 3.4 5.8-.9 4.2-4.2 8.2-9.5 9.6-1.9.5-3.8.6-5.2-.1-.9-.4-1.3-1.4-.9-2.2.3-.7 1.1-1 1.9-.9 2 .2 4.3-.7 6.1-2.6 1.4-1.5 2.1-3.3 2.1-5.1-.1-2.2.8-4.7 2.1-4.5Z" />
    </svg>
  );
}

export function SpiceDots({ level }: { level: number }) {
  const clamped = Math.min(5, Math.max(0, Math.round(level)));
  if (clamped === 0) {
    return (
      <span
        className="text-xs font-medium text-[var(--ink-muted)]"
        title="Spice 0 of 5"
      >
        Mild
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-0.5"
      title={`Spice ${clamped} of 5`}
      aria-label={`Spice ${clamped} of 5`}
    >
      {Array.from({ length: 5 }).map((_, idx) => (
        <ChilliIcon key={idx} active={idx < clamped} />
      ))}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* PriceCoin (Bronze = Budget, Silver = Moderate, Gold = Premium)             */
/* -------------------------------------------------------------------------- */

const PRICE_BAND_META: Readonly<
  Record<
    number,
    { label: string; coinClass: string; innerClass: string; dotClass: string }
  >
> = {
  1: {
    label: "Budget",
    coinClass:
      "bg-gradient-to-br from-orange-400 via-amber-700 to-amber-900 border-amber-950/30",
    innerClass: "border-orange-200/50",
    dotClass: "bg-orange-100/90",
  },
  2: {
    label: "Moderate",
    coinClass:
      "bg-gradient-to-br from-slate-100 via-slate-300 to-slate-500 border-slate-600/30",
    innerClass: "border-white/70",
    dotClass: "bg-slate-600/75",
  },
  3: {
    label: "Premium",
    coinClass:
      "bg-gradient-to-br from-yellow-200 via-amber-400 to-yellow-700 border-amber-800/35",
    innerClass: "border-yellow-100/80",
    dotClass: "bg-amber-900/75",
  },
};

export function PriceCoin({
  band,
  showLabel = true,
  labelOverride,
  size = "sm",
}: {
  band: number;
  showLabel?: boolean;
  labelOverride?: string;
  size?: "xs" | "sm";
}) {
  const clamped = band <= 1 ? 1 : band >= 3 ? 3 : 2;
  const meta = PRICE_BAND_META[clamped]!;
  const label = labelOverride ?? meta.label;

  return (
    <span
      className="inline-flex items-center gap-1.5"
      title={label}
      aria-label={`Price tier: ${label}`}
    >
      <span
        aria-hidden="true"
        className={cn(
          "inline-flex shrink-0 items-center justify-center rounded-full border shadow-sm",
          size === "xs" ? "h-3.5 w-3.5" : "h-4 w-4",
          meta.coinClass,
        )}
      >
        <span
          className={cn(
            "flex items-center justify-center rounded-full border",
            size === "xs" ? "h-2.5 w-2.5" : "h-3 w-3",
            meta.innerClass,
          )}
        >
          <span
            className={cn(
              "rounded-full",
              size === "xs" ? "h-1 w-1" : "h-1 w-1",
              meta.dotClass,
            )}
          />
        </span>
      </span>
      {showLabel && (
        <span className="font-medium text-[var(--ink-muted)]">{label}</span>
      )}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* CoverBlock (deterministic warm tint per restaurant id)                     */
/* -------------------------------------------------------------------------- */

export function CoverBlock({
  id,
  cuisine,
  ratio = "video",
  muted = false,
  className,
}: {
  id: string;
  cuisine: string;
  ratio?: "video" | "square";
  muted?: boolean;
  className?: string;
}) {
  const bg = getCoverColorVar(id);
  const initial = cuisine.trim().charAt(0).toUpperCase() || "T";
  return (
    <div
      className={cn(
        "relative flex items-center justify-center overflow-hidden rounded-xl",
        ratio === "video" ? "aspect-video w-full" : "aspect-square h-24 w-24 shrink-0",
        muted && "grayscale opacity-75",
        className,
      )}
      style={{ backgroundColor: bg }}
      aria-hidden="true"
    >
      <div className="flex flex-col items-center gap-1 text-[var(--ink-muted)]">
        <UtensilsCrossed className={ratio === "video" ? "h-7 w-7 opacity-45" : "h-5 w-5 opacity-45"} />
        <span
          className={cn(
            "font-bold tracking-tight text-[var(--ink)] opacity-45",
            ratio === "video" ? "text-2xl" : "text-lg",
          )}
        >
          {initial}
        </span>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* QuantityStepper                                                            */
/* -------------------------------------------------------------------------- */

export function QuantityStepper({
  quantity,
  onDecrement,
  onIncrement,
  disabled = false,
  itemName = "item",
}: {
  quantity: number;
  onDecrement: () => void;
  onIncrement: () => void;
  disabled?: boolean;
  itemName?: string;
}) {
  return (
    <div className="inline-flex h-10 items-center overflow-hidden rounded-[10px] border border-[var(--brand)] bg-[var(--surface)]">
      <button
        type="button"
        onClick={onDecrement}
        disabled={disabled}
        aria-label={
          quantity === 1
            ? `Remove ${itemName} from cart`
            : `Decrease quantity of ${itemName}`
        }
        className="flex h-full w-9 items-center justify-center text-[var(--brand)] transition-colors hover:bg-[var(--brand-tint)] disabled:opacity-45"
      >
        {quantity === 1 ? (
          <Trash2 className="h-4 w-4" />
        ) : (
          <Minus className="h-4 w-4" />
        )}
      </button>
      <span
        className="min-w-[28px] text-center text-sm font-semibold tabular-nums text-[var(--ink)]"
        aria-live="polite"
      >
        {quantity}
      </span>
      <button
        type="button"
        onClick={onIncrement}
        disabled={disabled || quantity >= 20}
        aria-label={`Increase quantity of ${itemName}`}
        className="flex h-full w-9 items-center justify-center text-[var(--brand)] transition-colors hover:bg-[var(--brand-tint)] disabled:opacity-45"
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* BillSummary                                                                */
/* -------------------------------------------------------------------------- */

export function BillSummary({
  subtotal,
  deliveryCharge,
  tax,
  total,
  estimated = false,
}: {
  subtotal: number;
  deliveryCharge: number;
  tax: number;
  total: number;
  estimated?: boolean;
}) {
  return (
    <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-[var(--ink)]">Bill summary</h3>
        {estimated && (
          <span className="rounded-full bg-[var(--surface-warm)] px-2.5 py-0.5 text-xs font-medium text-[var(--ink-muted)]">
            Estimated
          </span>
        )}
      </div>
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between text-[var(--ink-muted)]">
          <dt>Item total</dt>
          <dd className="tabular-nums text-[var(--ink)]">{formatRupees(subtotal)}</dd>
        </div>
        <div className="flex justify-between text-[var(--ink-muted)]">
          <dt>Delivery charge</dt>
          <dd className="tabular-nums text-[var(--ink)]">
            {formatRupees(deliveryCharge)}
          </dd>
        </div>
        <div className="flex justify-between text-[var(--ink-muted)]">
          <dt>Food GST (5%)</dt>
          <dd className="tabular-nums text-[var(--ink)]">{formatRupees(tax)}</dd>
        </div>
        <div className="flex justify-between border-t border-[var(--line)] pt-2.5 text-base font-bold text-[var(--ink)]">
          <dt>Total payable</dt>
          <dd className="tabular-nums">{formatRupees(total)}</dd>
        </div>
      </dl>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* StatusTimeline                                                             */
/* -------------------------------------------------------------------------- */

const STEPS: OrderStatus[] = [
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
];

export function StatusTimeline({
  status,
  history,
  compact = false,
}: {
  status: OrderStatus;
  history: { status: OrderStatus; at: string }[];
  compact?: boolean;
}) {
  if (status === "CANCELLED") {
    const cancelledEvent = history.find((h) => h.status === "CANCELLED");
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-[var(--line)] bg-[var(--error-tint)] px-4 py-3 text-sm text-[var(--error)]">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[var(--error)] text-white">
          <X className="h-4 w-4" />
        </span>
        <div>
          <p className="font-semibold">Order cancelled</p>
          {cancelledEvent && (
            <p className="text-xs opacity-85">{formatTime(cancelledEvent.at)}</p>
          )}
        </div>
      </div>
    );
  }

  const effectiveIdx =
    status === "PLACED" ? -1 : STEPS.indexOf(status);

  return (
    <ol
      className={cn(
        "flex gap-4",
        compact ? "flex-col gap-2" : "flex-col md:flex-row md:items-start md:gap-2",
      )}
    >
      {STEPS.map((step, idx) => {
        const done = idx < effectiveIdx || status === "DELIVERED";
        const current = idx === effectiveIdx && status !== "DELIVERED";
        const ev = history.find((h) => h.status === step);
        return (
          <li
            key={step}
            className={cn(
              "flex items-center gap-3",
              !compact && "md:flex-1 md:flex-col md:items-center md:text-center",
            )}
          >
            <span
              className={cn(
                "flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-semibold transition-colors",
                done &&
                  "border-[var(--success)] bg-[var(--success)] text-white",
                current &&
                  "animate-status-pulse border-[var(--brand)] bg-[var(--brand)] text-white",
                !done &&
                  !current &&
                  "border-[var(--line)] bg-[var(--surface)] text-[var(--ink-muted)]",
              )}
              aria-current={current ? "step" : undefined}
            >
              {done ? <Check className="h-3.5 w-3.5" /> : idx + 1}
            </span>
            <div className="min-w-0">
              <p
                className={cn(
                  "text-sm font-medium",
                  done || current
                    ? "text-[var(--ink)]"
                    : "text-[var(--ink-muted)]",
                )}
              >
                {formatOrderStatus(step)}
              </p>
              {ev && (
                <p className="text-xs text-[var(--ink-muted)]">
                  {formatTime(ev.at)}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/* -------------------------------------------------------------------------- */
/* EmptyState                                                                 */
/* -------------------------------------------------------------------------- */

export function EmptyState({
  title,
  actionLabel,
  actionHref,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  actionHref?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-[var(--line)] bg-[var(--surface-warm)] px-6 py-12 text-center">
      <svg
        width="56"
        height="56"
        viewBox="0 0 56 56"
        fill="none"
        className="mb-4"
        aria-hidden="true"
      >
        <circle cx="28" cy="28" r="22" stroke="var(--ink-muted)" strokeWidth="1.75" />
        <path
          d="M19 32c2-6 16-6 18 0"
          stroke="var(--brand)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="28" cy="22" r="3" fill="var(--brand)" />
      </svg>
      <p className="text-base font-medium text-[var(--ink)]">{title}</p>
      {actionLabel && actionHref && (
        <Link
          href={actionHref}
          className="mt-4 inline-flex h-11 items-center justify-center rounded-[10px] bg-[var(--brand)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)]"
        >
          {actionLabel}
        </Link>
      )}
      {actionLabel && !actionHref && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex h-11 items-center justify-center rounded-[10px] bg-[var(--brand)] px-5 text-sm font-semibold text-white transition-colors hover:bg-[var(--brand-hover)]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* SkeletonCard                                                               */
/* -------------------------------------------------------------------------- */

export function SkeletonCard() {
  return (
    <div
      className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)]"
      aria-hidden="true"
    >
      <div className="animate-skeleton aspect-video w-full bg-[var(--blocked-tint)]" />
      <div className="space-y-2.5 p-4">
        <div className="animate-skeleton h-5 w-2/3 rounded bg-[var(--blocked-tint)]" />
        <div className="animate-skeleton h-4 w-1/2 rounded bg-[var(--blocked-tint)]" />
        <div className="animate-skeleton h-4 w-3/4 rounded bg-[var(--blocked-tint)]" />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Modal                                                                      */
/* -------------------------------------------------------------------------- */

export function Modal({
  open,
  title,
  warning = false,
  dismissible = true,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  warning?: boolean;
  dismissible?: boolean;
  onClose?: () => void;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open || !dismissible || !onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, dismissible, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="twiggy-modal-title"
      onClick={(e) => {
        if (dismissible && onClose && e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-t-2xl bg-[var(--surface)] sm:rounded-2xl"
        style={{ boxShadow: "var(--shadow-float)" }}
      >
        <div
          className={cn(
            "flex items-center justify-between border-b border-[var(--line)] px-5 py-4",
            warning && "bg-[var(--warning-tint)] text-[var(--warning)]",
          )}
        >
          <h2 id="twiggy-modal-title" className="text-lg font-semibold">
            {title}
          </h2>
          {dismissible && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-black/5"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function SpicyBadge({ level }: { level: number }) {
  if (level < 3) return null;
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--brand-tint)] px-2 py-0.5 text-xs font-medium text-[var(--brand)]">
      <Flame className="h-3 w-3" />
      Spicy
    </span>
  );
}
