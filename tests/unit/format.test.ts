import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatMinutes,
  formatOrderStatus,
  formatRupees,
  formatTime,
  getCoverColorVar,
  getPriceBandText,
} from "@/lib/format";

describe("UI format helpers and design token rule", () => {
  it("formats rupees with Indian digit grouping and no decimals", () => {
    expect(formatRupees(249)).toBe("₹249");
    expect(formatRupees(2000)).toBe("₹2,000");
    expect(formatRupees(125000)).toBe("₹1,25,000");
  });

  it("formats minutes, clock times, dates, order statuses, and cover tints deterministically", () => {
    expect(formatMinutes(18)).toBe("18 min");
    expect(formatMinutes(-3)).toBe("0 min");
    expect(formatTime("2026-12-24T14:15:00.000Z")).toMatch(/7:45\s?pm/);
    expect(
      formatDate("2026-12-23T12:00:00.000Z", new Date("2026-12-24T12:00:00.000Z")),
    ).toBe("23 Dec");
    expect(getPriceBandText(2)).toBe("₹₹");
    expect(formatOrderStatus("OUT_FOR_DELIVERY")).toBe("Out for delivery");
    expect(getCoverColorVar("R001")).toBe(getCoverColorVar("R001"));
    expect(getCoverColorVar("R001")).toMatch(/^var\(--cover-[1-8]\)$/);
  });

  it("uses CSS variables only — no raw hex colours inside components or pages", () => {
    const dirs = [
      path.resolve(process.cwd(), "src/components"),
      path.resolve(process.cwd(), "app"),
    ];
    for (const dir of dirs) {
      for (const entry of fs.readdirSync(dir, {
        withFileTypes: true,
        recursive: true,
      })) {
        if (!entry.isFile() || !entry.name.endsWith(".tsx")) continue;
        const full = path.join(entry.parentPath, entry.name);
        const content = fs.readFileSync(full, "utf8");
        expect(content, `${full} contains a raw hex colour`).not.toMatch(
          /#[0-9a-fA-F]{6}\b/,
        );
      }
    }
  });
});
