import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  addToCartInputSchema,
  placeOrderInputSchema,
  searchRestaurantsInputSchema,
  updateCartInputSchema,
} from "@/lib/commerce-schemas";

describe("commerce schemas & route boundary checks", () => {
  it("rejects unknown fields such as user_id and address on write schemas", () => {
    expect(
      placeOrderInputSchema.safeParse({
        confirmation_id: "cnf_abc",
        address: "221B Baker Street",
      }).success,
    ).toBe(false);

    expect(
      placeOrderInputSchema.safeParse({
        confirmation_id: "cnf_abc",
        user_id: "spoof",
      }).success,
    ).toBe(false);

    expect(
      addToCartInputSchema.safeParse({
        dish_id: "D0001",
        quantity: 1,
        extra: true,
      }).success,
    ).toBe(false);

    expect(
      addToCartInputSchema.safeParse({ dish_id: "D0001", quantity: 21 }).success,
    ).toBe(false);

    expect(
      updateCartInputSchema.safeParse({ dish_id: "D0001", quantity: 0 }).success,
    ).toBe(true);

    expect(
      searchRestaurantsInputSchema.safeParse({ limit: 11 }).success,
    ).toBe(false);
  });

  it("ensures no route handler under app/api queries Drizzle tables directly", () => {
    const apiDir = path.resolve(process.cwd(), "app/api");
    const files: string[] = [];

    function walk(dir: string) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.name.endsWith(".ts")) files.push(full);
      }
    }
    walk(apiDir);
    expect(files.length).toBeGreaterThanOrEqual(10);

    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      expect(content, `${file} imports @/db/schema`).not.toMatch(
        /from\s+["']@\/db\/schema["']/,
      );
      expect(content, `${file} imports drizzle-orm`).not.toMatch(
        /from\s+["']drizzle-orm/,
      );
    }
  });
});
