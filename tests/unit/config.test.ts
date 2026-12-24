import { describe, expect, it } from "vitest";
import { parseConfig } from "@/lib/config";

const validEnv = {
  DATABASE_URL: "postgresql://postgres:postgres@localhost:5432/twiggy",
  APP_URL: "http://localhost:3000",
  BETTER_AUTH_URL: "http://localhost:3000",
  BETTER_AUTH_SECRET: "a-very-long-test-secret-of-at-least-32-chars",
};

describe("config validation", () => {
  it("parses valid minimal environment with expected defaults", () => {
    const cfg = parseConfig(validEnv);
    expect(cfg.DATABASE_URL).toBe(validEnv.DATABASE_URL);
    expect(cfg.DELIVERY_FEE).toBe(30);
    expect(cfg.TAX_RATE).toBe(0.05);
    expect(cfg.TRAVEL_SPEED_KMH).toBe(20);
    expect(cfg.HANDOVER_MIN).toBe(5);
    expect(cfg.CONFIRMATION_TTL_MIN).toBe(10);
    expect(cfg.HIGH_VALUE_LIMIT).toBe(2000);
    expect(cfg.SIM_SPEED).toBe(30);
    expect(cfg.EVAL_TOKEN_RATE_LIMIT).toBe(300);
    expect(cfg.LLM_PROVIDER).toBe("google");
    expect(cfg.LLM_FALLBACKS).toEqual([]);
  });

  it("throws when DATABASE_URL is missing", () => {
    expect(() =>
      parseConfig({
        ...validEnv,
        DATABASE_URL: undefined,
      }),
    ).toThrow(/DATABASE_URL/);
  });

  it("throws when BETTER_AUTH_SECRET is missing or too short", () => {
    expect(() =>
      parseConfig({
        ...validEnv,
        BETTER_AUTH_SECRET: "short",
      }),
    ).toThrow(/BETTER_AUTH_SECRET/);
  });

  it("throws when APP_URL is not a valid URL", () => {
    expect(() =>
      parseConfig({
        ...validEnv,
        APP_URL: "not-a-url",
      }),
    ).toThrow(/APP_URL/);
  });

  it("parses comma-separated LLM_FALLBACKS and numeric overrides", () => {
    const cfg = parseConfig({
      ...validEnv,
      LLM_FALLBACKS: "groq:llama, openrouter:free",
      DELIVERY_FEE: "40",
      TAX_RATE: "0.1",
      SIM_SPEED: "15",
    });
    expect(cfg.LLM_FALLBACKS).toEqual(["groq:llama", "openrouter:free"]);
    expect(cfg.DELIVERY_FEE).toBe(40);
    expect(cfg.TAX_RATE).toBe(0.1);
    expect(cfg.SIM_SPEED).toBe(15);
  });

  it("treats blank strings from .env.example as unset defaults for optional settings", () => {
    const cfg = parseConfig({
      ...validEnv,
      LLM_PROVIDER: "",
      LLM_MODEL: "",
      LLM_FALLBACKS: "",
      DELIVERY_FEE: "",
      TAX_RATE: "",
      TRAVEL_SPEED_KMH: "",
      HANDOVER_MIN: "",
      CONFIRMATION_TTL_MIN: "",
      HIGH_VALUE_LIMIT: "",
      SIM_SPEED: "",
      EVAL_TOKEN_RATE_LIMIT: "",
    });
    expect(cfg.LLM_PROVIDER).toBe("google");
    expect(cfg.LLM_MODEL).toBe("gemini-3.8-flash");
    expect(cfg.DELIVERY_FEE).toBe(30);
    expect(cfg.TAX_RATE).toBe(0.05);
    expect(cfg.TRAVEL_SPEED_KMH).toBe(20);
    expect(cfg.HANDOVER_MIN).toBe(5);
    expect(cfg.CONFIRMATION_TTL_MIN).toBe(10);
    expect(cfg.HIGH_VALUE_LIMIT).toBe(2000);
    expect(cfg.SIM_SPEED).toBe(30);
    expect(cfg.EVAL_TOKEN_RATE_LIMIT).toBe(300);
  });
});
