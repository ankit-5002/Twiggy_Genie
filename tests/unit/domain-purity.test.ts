import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

describe("src/domain purity", () => {
  it("never imports database, Next.js, or outer layer modules", () => {
    const domainDir = path.resolve(process.cwd(), "src/domain");
    const files = fs.readdirSync(domainDir).filter((f) => f.endsWith(".ts"));
    expect(files.length).toBeGreaterThanOrEqual(8);

    const forbidden = [
      /from\s+["']drizzle-orm/,
      /from\s+["']@neondatabase/,
      /from\s+["']pg["']/,
      /from\s+["']next/,
      /from\s+["']@\/(db|services|mcp|agent|lib)/,
      /fetch\s*\(/,
    ];

    for (const file of files) {
      const content = fs.readFileSync(path.join(domainDir, file), "utf8");
      for (const rule of forbidden) {
        expect(rule.test(content), `${file} matched forbidden pattern ${rule}`).toBe(
          false,
        );
      }
    }
  });
});
