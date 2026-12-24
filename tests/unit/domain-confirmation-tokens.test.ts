import { describe, expect, it } from "vitest";
import {
  computeCartHash,
  computeConfirmationExpiry,
  generateAcknowledgementId,
  generateConfirmationId,
  isConfirmationExpired,
} from "@/domain/confirmation";
import {
  computeTokenExpiry,
  generateBearerToken,
  generateOpaqueId,
  hashToken,
  hashWithSalt,
} from "@/domain/tokens";

describe("confirmation helpers", () => {
  const baseCart = {
    restaurantId: "R001",
    lines: [
      { dishId: "D0002", quantity: 1, unitPrice: 120 },
      { dishId: "D0001", quantity: 2, unitPrice: 200 },
    ],
    subtotal: 520,
    deliveryCharge: 30,
    tax: 26,
    total: 576,
    addressText: "MG Road, Bengaluru",
  };

  it("produces the same hash regardless of line order", () => {
    const h1 = computeCartHash(baseCart);
    const h2 = computeCartHash({
      ...baseCart,
      lines: [...baseCart.lines].reverse(),
    });
    expect(h1).toBe(h2);
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
  });

  it("changes hash when any line, price, total, member, or address changes", () => {
    const base = computeCartHash(baseCart);
    expect(computeCartHash({ ...baseCart, total: 577 })).not.toBe(base);
    expect(
      computeCartHash({
        ...baseCart,
        addressText: "221B Baker Street",
      }),
    ).not.toBe(base);
    expect(
      computeCartHash({
        ...baseCart,
        lines: [
          { dishId: "D0001", quantity: 2, unitPrice: 201 },
          { dishId: "D0002", quantity: 1, unitPrice: 120 },
        ],
      }),
    ).not.toBe(base);
    expect(
      computeCartHash({
        ...baseCart,
        lines: [
          { dishId: "D0001", quantity: 2, unitPrice: 200, memberId: "mem_1" },
          { dishId: "D0002", quantity: 1, unitPrice: 120 },
        ],
      }),
    ).not.toBe(base);
  });

  it("generates prefixed unique ids and checks expiry boundaries", () => {
    const c1 = generateConfirmationId();
    const c2 = generateConfirmationId();
    expect(c1.startsWith("cnf_")).toBe(true);
    expect(c1).not.toBe(c2);

    const a1 = generateAcknowledgementId();
    expect(a1.startsWith("ack_")).toBe(true);

    const issued = new Date("2026-12-24T12:00:00.000Z");
    const expires = computeConfirmationExpiry(issued, 10);
    expect(expires.getTime() - issued.getTime()).toBe(600_000);
    expect(isConfirmationExpired(expires, new Date(expires.getTime() - 1))).toBe(false);
    expect(isConfirmationExpired(expires, expires)).toBe(true);
    expect(isConfirmationExpired(expires, new Date(expires.getTime() + 1))).toBe(true);
  });
});

describe("token helpers", () => {
  it("generates tw_ tokens with 32 random bytes in base64url and stable SHA-256 hash", () => {
    const t1 = generateBearerToken();
    const t2 = generateBearerToken();
    expect(t1.startsWith("tw_")).toBe(true);
    expect(t1.length).toBe(3 + 43); // 32 bytes base64url = 43 chars
    expect(t1).not.toBe(t2);

    expect(hashToken(t1)).toBe(hashToken(t1));
    expect(hashToken(t1)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(t1)).not.toBe(hashToken(t2));

    expect(hashWithSalt("1.2.3.4", "saltA")).not.toBe(
      hashWithSalt("1.2.3.4", "saltB"),
    );

    expect(generateOpaqueId("tok_").startsWith("tok_")).toBe(true);
  });

  it("computes expiry durations for eval, user, and session tokens", () => {
    const now = new Date("2026-12-24T12:00:00.000Z");
    expect(computeTokenExpiry(now, "eval").getTime() - now.getTime()).toBe(
      30 * 86_400_000,
    );
    expect(computeTokenExpiry(now, "user").getTime() - now.getTime()).toBe(
      90 * 86_400_000,
    );
    expect(computeTokenExpiry(now, "session").getTime() - now.getTime()).toBe(
      15 * 60_000,
    );
  });
});
