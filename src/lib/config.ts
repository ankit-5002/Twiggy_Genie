import { z } from "zod";

const optionalNonEmpty = z
  .string()
  .optional()
  .transform((val) => {
    const trimmed = val?.trim();
    return trimmed && trimmed.length > 0 ? trimmed : undefined;
  });

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),

  // Database
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  DATABASE_URL_DIRECT: optionalNonEmpty,

  // App and Auth
  APP_URL: z.string().url("APP_URL must be a valid URL"),
  BETTER_AUTH_URL: z.string().url("BETTER_AUTH_URL must be a valid URL"),
  BETTER_AUTH_SECRET: z
    .string()
    .min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  IP_HASH_SALT: optionalNonEmpty,

  // Google OAuth (optional)
  GOOGLE_CLIENT_ID: optionalNonEmpty,
  GOOGLE_CLIENT_SECRET: optionalNonEmpty,

  // LLM (model defaults only live here and in src/agent/model.ts)
  LLM_PROVIDER: z.enum(["google", "groq", "openrouter"]).default("google"),
  LLM_MODEL: z.string().min(1).default("gemini-3.8-flash"),
  LLM_FALLBACKS: z
    .string()
    .default("")
    .transform((val) =>
      val
        .split(",")
        .map((s) => s.trim())
        .filter((s) => s.length > 0),
    ),
  GOOGLE_GENERATIVE_AI_API_KEY: optionalNonEmpty,
  GROQ_API_KEY: optionalNonEmpty,
  OPENROUTER_API_KEY: optionalNonEmpty,

  // Voice / Sarvam (optional)
  SARVAM_API_KEY: optionalNonEmpty,
  SARVAM_STT_MODEL: optionalNonEmpty,

  // Domain and simulator settings
  DELIVERY_FEE: z.coerce.number().int().min(0).default(30),
  TAX_RATE: z.coerce.number().min(0).max(1).default(0.05),
  TRAVEL_SPEED_KMH: z.coerce.number().positive().default(20),
  HANDOVER_MIN: z.coerce.number().int().min(0).default(5),
  CONFIRMATION_TTL_MIN: z.coerce.number().int().positive().default(10),
  HIGH_VALUE_LIMIT: z.coerce.number().int().positive().default(2000),
  SIM_SPEED: z.coerce.number().positive().default(30),
  EVAL_TOKEN_RATE_LIMIT: z.coerce.number().int().positive().default(300),
});

export type AppConfig = z.infer<typeof envSchema>;

export function parseConfig(raw: Record<string, string | undefined>): AppConfig {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${details}`);
  }
  return result.data;
}

let cachedConfig: AppConfig | null = null;

export function getConfig(): AppConfig {
  if (!cachedConfig) {
    cachedConfig = parseConfig(process.env);
  }
  return cachedConfig;
}

export function resetConfigCacheForTest(): void {
  cachedConfig = null;
}
