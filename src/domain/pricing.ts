import {
  DEFAULT_DELIVERY_FEE,
  DEFAULT_HIGH_VALUE_LIMIT,
  DEFAULT_TAX_RATE,
} from "./constants";

export interface BillLineInput {
  unitPrice: number;
  quantity: number;
}

export interface PricingSettings {
  deliveryFee?: number;
  taxRate?: number;
  highValueLimit?: number;
}

export interface LimitOptions {
  profileBudget?: number | null;
  maxTotal?: number | null;
}

export interface ComputedBill {
  subtotal: number;
  deliveryCharge: number;
  tax: number;
  total: number;
  limitAmount: number | null;
  requiresHighValueAck: boolean;
  requiresOverLimitAck: boolean;
  overBy: number;
}

export function resolveEffectiveLimit(limits?: LimitOptions): number | null {
  const candidates: number[] = [];
  if (limits?.profileBudget != null && limits.profileBudget > 0) {
    candidates.push(Math.round(limits.profileBudget));
  }
  if (limits?.maxTotal != null && limits.maxTotal > 0) {
    candidates.push(Math.round(limits.maxTotal));
  }
  if (candidates.length === 0) {
    return null;
  }
  return Math.min(...candidates);
}

export function computeBill(
  lines: readonly BillLineInput[],
  settings?: PricingSettings,
  limits?: LimitOptions,
): ComputedBill {
  const deliveryFee = settings?.deliveryFee ?? DEFAULT_DELIVERY_FEE;
  const taxRate = settings?.taxRate ?? DEFAULT_TAX_RATE;
  const highValueLimit = settings?.highValueLimit ?? DEFAULT_HIGH_VALUE_LIMIT;

  let subtotal = 0;
  for (const line of lines) {
    subtotal += Math.round(line.unitPrice) * line.quantity;
  }

  const deliveryCharge = lines.length > 0 && subtotal > 0 ? Math.round(deliveryFee) : 0;
  const tax = lines.length > 0 && subtotal > 0 ? Math.round(subtotal * taxRate) : 0;
  const total = subtotal + deliveryCharge + tax;

  const limitAmount = resolveEffectiveLimit(limits);
  const requiresHighValueAck = total > highValueLimit;
  const requiresOverLimitAck = limitAmount !== null && total > limitAmount;
  const overBy =
    limitAmount !== null && total > limitAmount ? total - limitAmount : 0;

  return {
    subtotal,
    deliveryCharge,
    tax,
    total,
    limitAmount,
    requiresHighValueAck,
    requiresOverLimitAck,
    overBy,
  };
}
