import { describe, expect, it } from "vitest";
import { extractBearerToken, getClientIp, isSameOrigin } from "@/lib/caller";
import { getWindowStart, hashClientIp } from "@/services/rate-limit";

describe("caller and rate-limit pure helpers", () => {
  it("extracts bearer token cleanly and ignores malformed headers", () => {
    expect(
      extractBearerToken(
        new Request("http://localhost:3000/mcp", {
          headers: { Authorization: "Bearer tw_abc123" },
        }),
      ),
    ).toBe("tw_abc123");

    expect(
      extractBearerToken(
        new Request("http://localhost:3000/mcp", {
          headers: { Authorization: "bearer tw_lower" },
        }),
      ),
    ).toBe("tw_lower");

    expect(
      extractBearerToken(
        new Request("http://localhost:3000/mcp", {
          headers: { Authorization: "Basic dXNlcjpwYXNz" },
        }),
      ),
    ).toBeNull();

    expect(
      extractBearerToken(new Request("http://localhost:3000/mcp")),
    ).toBeNull();
  });

  it("checks same-origin accurately for cookie-authenticated mutations", () => {
    process.env.DATABASE_URL = "postgresql://postgres:postgres@localhost:5432/t";
    process.env.APP_URL = "http://localhost:3000";
    process.env.BETTER_AUTH_URL = "http://localhost:3000";
    process.env.BETTER_AUTH_SECRET = "test-secret-that-is-at-least-32-chars-long";

    expect(
      isSameOrigin(
        new Request("http://localhost:3000/api/me/profile", {
          method: "PATCH",
          headers: { Origin: "http://localhost:3000" },
        }),
      ),
    ).toBe(true);

    expect(
      isSameOrigin(
        new Request("http://localhost:3000/api/me/profile", {
          method: "PATCH",
          headers: { Origin: "https://evil.example" },
        }),
      ),
    ).toBe(false);
  });

  it("extracts client IP and hashes it with salt", () => {
    const req = new Request("http://localhost:3000/api/eval/token", {
      headers: { "x-forwarded-for": "203.0.113.5, 10.0.0.1" },
    });
    expect(getClientIp(req)).toBe("203.0.113.5");
    expect(hashClientIp("203.0.113.5", "salt")).toMatch(/^[0-9a-f]{64}$/);
    expect(hashClientIp("203.0.113.5", "salt")).not.toContain("203.0.113.5");
  });

  it("floors timestamps to rate-limit window boundaries", () => {
    const now = new Date("2026-12-24T12:34:56.789Z");
    expect(getWindowStart(now, 3600).toISOString()).toBe(
      "2026-12-24T12:00:00.000Z",
    );
  });
});
