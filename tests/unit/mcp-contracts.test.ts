import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ERROR_CODES } from "@/domain/constants";
import { DEFAULT_ERROR_MESSAGES, formatToolError } from "@/mcp/errors";
import { TWIGGY_TOOLS } from "@/mcp/register";

describe("MCP tool contracts and error codes", () => {
  it("registers all 9 required tools with no user_id or address inputs", () => {
    const names = TWIGGY_TOOLS.map((t) => t.name);
    expect(names).toEqual([
      "search_restaurants",
      "get_menu",
      "add_to_cart",
      "update_cart",
      "view_cart",
      "preview_order",
      "place_order",
      "track_order",
      "cancel_order",
    ]);

    for (const tool of TWIGGY_TOOLS) {
      expect(tool.title.length).toBeGreaterThan(3);
      expect(tool.description.length).toBeGreaterThan(40);
      const shape = tool.inputSchema.shape as Record<string, unknown>;
      expect(shape).not.toHaveProperty("user_id");
      expect(shape).not.toHaveProperty("userId");
      expect(shape).not.toHaveProperty("address");
      expect(shape).not.toHaveProperty("delivery_address");
    }

    const readOnly = TWIGGY_TOOLS.filter((t) => t.annotations.readOnlyHint).map(
      (t) => t.name,
    );
    expect(readOnly).toEqual([
      "search_restaurants",
      "get_menu",
      "view_cart",
      "track_order",
    ]);

    const place = TWIGGY_TOOLS.find((t) => t.name === "place_order")!;
    expect(place.description.toLowerCase()).toContain("confirmation_id");
    expect(place.description.toLowerCase()).toContain("never replaces");

    const search = TWIGGY_TOOLS.find((t) => t.name === "search_restaurants")!;
    expect(search.description.toLowerCase()).toContain("untrusted data");
  });

  it("defines actionable messages for every TRD error code", () => {
    for (const code of ERROR_CODES) {
      expect(DEFAULT_ERROR_MESSAGES[code]).toBeTruthy();
      const formatted = formatToolError(code, undefined, { test: true });
      expect(formatted.isError).toBe(true);
      const parsed = JSON.parse(formatted.content[0].text) as {
        error: { code: string; message: string; details: { test: boolean } };
      };
      expect(parsed.error.code).toBe(code);
      expect(parsed.error.message.length).toBeGreaterThan(10);
      expect(parsed.error.details.test).toBe(true);
    }
  });

  it("ensures src/mcp and app/mcp never query Drizzle tables directly", () => {
    const dirs = [
      path.resolve(process.cwd(), "src/mcp"),
      path.resolve(process.cwd(), "app/mcp"),
    ];
    for (const dir of dirs) {
      for (const entry of fs.readdirSync(dir, {
        withFileTypes: true,
        recursive: true,
      })) {
        if (!entry.isFile() || !entry.name.endsWith(".ts")) continue;
        const full = path.join(entry.parentPath, entry.name);
        const content = fs.readFileSync(full, "utf8");
        expect(content, `${full} imports drizzle-orm`).not.toMatch(
          /from\s+["']drizzle-orm/,
        );
        expect(content, `${full} imports @/db/schema`).not.toMatch(
          /from\s+["']@\/db\/schema["']/,
        );
      }
    }
  });
});
