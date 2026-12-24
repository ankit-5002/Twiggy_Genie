import { createHash, randomBytes } from "node:crypto";
import { DEFAULT_CONFIRMATION_TTL_MIN } from "./constants";

export interface CartHashLine {
  dishId: string;
  quantity: number;
  unitPrice: number;
  memberId?: string | null;
}

export interface CartHashInput {
  restaurantId: string;
  lines: readonly CartHashLine[];
  subtotal: number;
  deliveryCharge: number;
  tax: number;
  total: number;
  addressText: string | null;
}

export function generateConfirmationId(): string {
  return `cnf_${randomBytes(16).toString("base64url")}`;
}

export function generateAcknowledgementId(): string {
  return `ack_${randomBytes(16).toString("base64url")}`;
}

export function computeCartHash(input: CartHashInput): string {
  const sortedLines = [...input.lines]
    .map((line) => ({
      dishId: line.dishId,
      memberId: line.memberId ?? null,
      quantity: line.quantity,
      unitPrice: line.unitPrice,
    }))
    .sort((a, b) => {
      const dishCmp = a.dishId.localeCompare(b.dishId);
      if (dishCmp !== 0) return dishCmp;
      return (a.memberId ?? "").localeCompare(b.memberId ?? "");
    });

  const canonical = JSON.stringify({
    restaurantId: input.restaurantId,
    lines: sortedLines,
    subtotal: input.subtotal,
    deliveryCharge: input.deliveryCharge,
    tax: input.tax,
    total: input.total,
    addressText: (input.addressText ?? "").trim(),
  });

  return createHash("sha256").update(canonical).digest("hex");
}

export function computeConfirmationExpiry(
  issuedAt: Date,
  ttlMinutes: number = DEFAULT_CONFIRMATION_TTL_MIN,
): Date {
  return new Date(issuedAt.getTime() + ttlMinutes * 60_000);
}

export function isConfirmationExpired(expiresAt: Date, now: Date): boolean {
  return now.getTime() >= expiresAt.getTime();
}
