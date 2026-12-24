import { describe, expect, it } from "vitest";
import { computeBill, resolveEffectiveLimit } from "@/domain/pricing";

describe("computeBill", () => {
  it("returns all zeros for an empty cart", () => {
    expect(computeBill([])).toEqual({
      subtotal: 0,
      deliveryCharge: 0,
      tax: 0,
      total: 0,
      limitAmount: null,
      requiresHighValueAck: false,
      requiresOverLimitAck: false,
      overBy: 0,
    });
  });

  it("computes subtotal + 30 delivery + rounded 5% GST in whole rupees", () => {
    // 250 * 0.05 = 12.5 -> rounds to 13 -> 250 + 30 + 13 = 293
    const b1 = computeBill([{ unitPrice: 250, quantity: 1 }]);
    expect(b1.subtotal).toBe(250);
    expect(b1.deliveryCharge).toBe(30);
    expect(b1.tax).toBe(13);
    expect(b1.total).toBe(293);

    // 280 * 0.05 = 14 -> 280 + 30 + 14 = 324 (exceeds a 300 limit!)
    const b2 = computeBill(
      [{ unitPrice: 280, quantity: 1 }],
      undefined,
      { maxTotal: 300 },
    );
    expect(b2.total).toBe(324);
    expect(b2.requiresOverLimitAck).toBe(true);
    expect(b2.overBy).toBe(24);
  });

  it("treats a limit equal to the total as within limit", () => {
    const bill = computeBill(
      [{ unitPrice: 250, quantity: 1 }],
      undefined,
      { profileBudget: 293 },
    );
    expect(bill.total).toBe(293);
    expect(bill.requiresOverLimitAck).toBe(false);
    expect(bill.overBy).toBe(0);
  });

  it("applies high-value boundary strictly above 2000 (1999, 2000, 2001)", () => {
    // With deliveryFee=0, taxRate=0 we can test exact totals cleanly
    const settings = { deliveryFee: 0, taxRate: 0, highValueLimit: 2000 };
    expect(
      computeBill([{ unitPrice: 1999, quantity: 1 }], settings)
        .requiresHighValueAck,
    ).toBe(false);
    expect(
      computeBill([{ unitPrice: 2000, quantity: 1 }], settings)
        .requiresHighValueAck,
    ).toBe(false);
    expect(
      computeBill([{ unitPrice: 2001, quantity: 1 }], settings)
        .requiresHighValueAck,
    ).toBe(true);
  });

  it("picks the lower of profileBudget and maxTotal as effective limit", () => {
    expect(
      resolveEffectiveLimit({ profileBudget: 500, maxTotal: 300 }),
    ).toBe(300);
    expect(
      resolveEffectiveLimit({ profileBudget: 300, maxTotal: 800 }),
    ).toBe(300);
    expect(resolveEffectiveLimit({ profileBudget: null, maxTotal: null })).toBeNull();
  });
});
