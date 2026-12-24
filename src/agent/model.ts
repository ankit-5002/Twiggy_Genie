import { createGoogle } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModel } from "ai";
import { ServiceError } from "@/services/errors";

export type LlmProvider = "google" | "groq" | "openrouter";

export interface ModelSpec {
  provider: LlmProvider;
  model: string;
}

export interface ModelFactoryEnv {
  LLM_PROVIDER?: LlmProvider;
  LLM_MODEL?: string;
  LLM_FALLBACKS?: readonly string[];
  GOOGLE_GENERATIVE_AI_API_KEY?: string;
  GROQ_API_KEY?: string;
  OPENROUTER_API_KEY?: string;
}

// This is the ONLY file in the repository that names LLM models.
const DEFAULT_MODELS: Readonly<Record<LlmProvider, string>> = {
  google: "gemini-3-flash-preview",
  groq: "openai/gpt-oss-120b",
  openrouter: "google/gemini-2.5-flash",
};

const AUTO_GOOGLE_BACKUP_MODEL = "gemini-3.1-flash-lite";
const AUTO_GROQ_FALLBACK_MODEL = "openai/gpt-oss-120b";

export function parseModelSpec(
  raw: string,
  defaultProvider: LlmProvider = "google",
): ModelSpec | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const colonIdx = trimmed.indexOf(":");
  if (colonIdx > 0) {
    const prov = trimmed.slice(0, colonIdx).trim().toLowerCase();
    const model = trimmed.slice(colonIdx + 1).trim();
    if (
      (prov === "google" || prov === "groq" || prov === "openrouter") &&
      model.length > 0
    ) {
      return { provider: prov, model };
    }
  }
  return { provider: defaultProvider, model: trimmed };
}

export function getModelCandidates(env: ModelFactoryEnv): ModelSpec[] {
  const primaryProvider: LlmProvider = env.LLM_PROVIDER ?? "google";
  const primaryModel = env.LLM_MODEL?.trim() || DEFAULT_MODELS[primaryProvider];

  const list: ModelSpec[] = [{ provider: primaryProvider, model: primaryModel }];

  for (const raw of env.LLM_FALLBACKS ?? []) {
    const parsed = parseModelSpec(raw, primaryProvider);
    if (
      parsed &&
      !list.some((x) => x.provider === parsed.provider && x.model === parsed.model)
    ) {
      list.push(parsed);
    }
  }

  // Fast Google Flash-Lite backup before falling back across providers
  if (
    env.GOOGLE_GENERATIVE_AI_API_KEY &&
    primaryProvider === "google" &&
    !list.some((x) => x.provider === "google" && x.model === AUTO_GOOGLE_BACKUP_MODEL)
  ) {
    list.push({ provider: "google", model: AUTO_GOOGLE_BACKUP_MODEL });
  }

  // Automatic Groq backup when GROQ_API_KEY is present and no Groq fallback is listed
  if (
    env.GROQ_API_KEY &&
    !list.some((x) => x.provider === "groq")
  ) {
    list.push({ provider: "groq", model: AUTO_GROQ_FALLBACK_MODEL });
  }

  return list;
}

export function hasProviderKey(
  provider: LlmProvider,
  env: ModelFactoryEnv,
): boolean {
  switch (provider) {
    case "google":
      return Boolean(env.GOOGLE_GENERATIVE_AI_API_KEY);
    case "groq":
      return Boolean(env.GROQ_API_KEY);
    case "openrouter":
      return Boolean(env.OPENROUTER_API_KEY);
  }
}

export function createLanguageModel(
  spec: ModelSpec,
  env: ModelFactoryEnv,
): LanguageModel {
  switch (spec.provider) {
    case "google": {
      const apiKey = env.GOOGLE_GENERATIVE_AI_API_KEY;
      if (!apiKey) {
        throw new Error("GOOGLE_GENERATIVE_AI_API_KEY is not configured.");
      }
      return createGoogle({ apiKey })(spec.model);
    }
    case "groq": {
      const apiKey = env.GROQ_API_KEY;
      if (!apiKey) {
        throw new Error("GROQ_API_KEY is not configured.");
      }
      return createGroq({ apiKey })(spec.model);
    }
    case "openrouter": {
      const apiKey = env.OPENROUTER_API_KEY;
      if (!apiKey) {
        throw new Error("OPENROUTER_API_KEY is not configured.");
      }
      return createOpenAI({
        apiKey,
        baseURL: "https://openrouter.ai/api/v1",
      }).chat(spec.model);
    }
  }
}

export function isRetryableModelError(err: unknown): boolean {
  if (!err) return false;
  const record = err as { statusCode?: number; status?: number; message?: string };
  const status = record.statusCode ?? record.status;
  if (status === 429 || (typeof status === "number" && status >= 500)) {
    return true;
  }
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes("429") ||
    msg.includes("rate limit") ||
    msg.includes("quota") ||
    msg.includes("resource exhausted") ||
    msg.includes("overloaded") ||
    msg.includes("503") ||
    msg.includes("502") ||
    msg.includes("500") ||
    msg.includes("timeout") ||
    msg.includes("abort")
  );
}

export async function runWithModelFallback<T>(
  env: ModelFactoryEnv,
  fn: (model: LanguageModel, spec: ModelSpec) => Promise<T>,
): Promise<{ result: T; spec: ModelSpec }> {
  const candidates = getModelCandidates(env).filter((s) =>
    hasProviderKey(s.provider, env),
  );

  if (candidates.length === 0) {
    throw new ServiceError(
      "RATE_LIMITED",
      503,
      "Genie is not configured yet. Please try again later.",
    );
  }

  let lastError: unknown = null;
  for (const spec of candidates) {
    try {
      const model = createLanguageModel(spec, env);
      const result = await fn(model, spec);
      return { result, spec };
    } catch (err) {
      lastError = err;
      if (!isRetryableModelError(err)) {
        throw err;
      }
    }
  }

  throw new ServiceError(
    "RATE_LIMITED",
    429,
    "Genie is busy right now. Please try again in a moment.",
    {
      cause: lastError instanceof Error ? lastError.name : "ModelExhausted",
    },
  );
}
