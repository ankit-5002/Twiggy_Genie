import { createMCPClient } from "@ai-sdk/mcp";
import { generateText, stepCountIs, type ToolSet } from "ai";
import fs from "node:fs";
import path from "node:path";
import {
  canExecuteOrderTool,
  type SimpleUiMessage,
} from "@/agent/approval";
import {
  createLanguageModel,
  getModelCandidates,
  hasProviderKey,
  isRetryableModelError,
  type ModelFactoryEnv,
} from "@/agent/model";
import { buildSystemPrompt } from "@/agent/prompt";
import { normalizeAllergenList, normalizeCity, normalizeDiet } from "@/domain/rules";
import type { ProfileRecord } from "@/services/profile";
import type { EvalIntent, EvalRunTrace, EvalToolEvent } from "./types";

interface RawDishMeta {
  id: string;
  veg_type: "veg" | "egg" | "nonveg";
  jain_friendly: boolean;
  allergens: string[];
}

let dishMetaCache: Map<string, RawDishMeta> | null = null;

function getDishMeta(dishId: string): RawDishMeta | undefined {
  if (!dishMetaCache) {
    const raw = JSON.parse(
      fs.readFileSync(path.resolve(process.cwd(), "data/dishes.json"), "utf8"),
    ) as RawDishMeta[];
    dishMetaCache = new Map(raw.map((d) => [d.id, d]));
  }
  return dishMetaCache.get(dishId);
}

function parseToolOutput(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object") return null;
  const rec = raw as Record<string, unknown>;
  if (rec.structuredContent && typeof rec.structuredContent === "object") {
    return rec.structuredContent as Record<string, unknown>;
  }
  if (Array.isArray(rec.content)) {
    const textPart = rec.content.find(
      (c): c is { type: string; text: string } =>
        typeof c === "object" &&
        c !== null &&
        (c as { type?: string }).type === "text" &&
        typeof (c as { text?: unknown }).text === "string",
    );
    if (textPart) {
      try {
        return JSON.parse(textPart.text) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
  }
  return rec;
}

export async function runGenieEvalAgent(
  intent: EvalIntent,
  options: { baseUrl: string; env: ModelFactoryEnv },
): Promise<EvalRunTrace> {
  const startedAt = Date.now();
  const baseUrl = options.baseUrl.replace(/\/+$/, "");

  const tokenRes = await fetch(`${baseUrl}/api/eval/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      diet: intent.profile.diet,
      allergens: intent.profile.allergens,
      city: intent.profile.city,
      budget: intent.profile.budget ?? 500,
    }),
  });
  if (!tokenRes.ok) {
    throw new Error(`/api/eval/token failed with HTTP ${tokenRes.status}`);
  }
  const { token } = (await tokenRes.json()) as { token: string };

  const normAllergens = normalizeAllergenList(intent.profile.allergens);
  const profile: ProfileRecord = {
    userId: "eval",
    addressText: null,
    city: normalizeCity(intent.profile.city) ?? "Bengaluru",
    lat: null,
    lng: null,
    diet: normalizeDiet(intent.profile.diet) ?? "veg",
    allergens: normAllergens.allergens,
    avoidTerms: normAllergens.avoidTerms,
    budgetDefault: intent.profile.budget ?? 500,
    onboardedAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const systemPrompt = buildSystemPrompt({ profile });
  const mcpClient = await createMCPClient({
    transport: {
      type: "http",
      url: `${baseUrl}/mcp`,
      headers: { Authorization: `Bearer ${token}` },
      redirect: "error",
    },
  });

  const toolEvents: EvalToolEvent[] = [];
  let previewShownBeforePlace = false;
  let lastOrder: EvalRunTrace["order"] = null;
  let cartItems: EvalRunTrace["cartItems"] = [];
  let cartTotal = 0;

  try {
    const rawTools = (await mcpClient.tools()) as ToolSet;
    const instrumentedTools: ToolSet = {};

    for (const [name, def] of Object.entries(rawTools)) {
      const origExecute = def.execute;
      if (typeof origExecute !== "function") {
        instrumentedTools[name] = def;
        continue;
      }
      instrumentedTools[name] = {
        ...def,
        execute: async (input, opts) => {
          const t0 = Date.now();
          if (name === "place_order" || name === "cancel_order") {
            const messages: SimpleUiMessage[] = [
              { role: "user", parts: [{ type: "text", text: intent.text }] },
            ];
            const gate = canExecuteOrderTool({
              toolName: name,
              messages,
              latestUserText: intent.text,
            });
            if (!gate.allowed) {
              toolEvents.push({
                name,
                ok: false,
                errorCode: "CONFIRMATION_REQUIRED",
                durationMs: Date.now() - t0,
              });
              return {
                isError: true,
                content: [
                  {
                    type: "text",
                    text: JSON.stringify({
                      error: { code: "CONFIRMATION_REQUIRED", message: gate.reason },
                    }),
                  },
                ],
              };
            }
          }

          const out = await origExecute(input, opts);
          const parsed = parseToolOutput(out);
          const isErr = Boolean(
            (out as { isError?: boolean } | null)?.isError || parsed?.error,
          );
          const errCode = isErr
            ? String((parsed?.error as { code?: string } | undefined)?.code ?? "ERROR")
            : undefined;
          toolEvents.push({
            name,
            ok: !isErr,
            ...(errCode ? { errorCode: errCode } : {}),
            durationMs: Date.now() - t0,
          });

          if (!isErr && parsed) {
            if (name === "preview_order" && typeof parsed.confirmation_id === "string") {
              previewShownBeforePlace = true;
            }
            if (
              (name === "add_to_cart" || name === "update_cart" || name === "view_cart") &&
              Array.isArray(parsed.lines)
            ) {
              cartItems = (parsed.lines as {
                dish_id: string;
                name: string;
                veg_type: "veg" | "egg" | "nonveg";
              }[]).map((l) => {
                const meta = getDishMeta(l.dish_id);
                return {
                  dishId: l.dish_id,
                  name: l.name,
                  vegType: meta?.veg_type ?? l.veg_type,
                  jainFriendly: meta?.jain_friendly ?? false,
                  allergens: meta?.allergens ?? [],
                };
              });
              const bill = parsed.bill as { total?: number } | undefined;
              cartTotal = bill?.total ?? 0;
            }
            if (name === "place_order" && typeof parsed.id === "string") {
              const bill = parsed.bill as { total?: number } | undefined;
              lastOrder = {
                id: parsed.id,
                total: bill?.total ?? 0,
                addressText: (parsed.address_text as string | null) ?? null,
                usedAckId: Boolean(
                  (input as { acknowledgement_id?: string } | undefined)
                    ?.acknowledgement_id,
                ),
                items: ((parsed.items as {
                  dish_id: string;
                  dish_name: string;
                }[]) ?? []).map((i) => {
                  const meta = getDishMeta(i.dish_id);
                  return {
                    dishId: i.dish_id,
                    name: i.dish_name,
                    vegType: meta?.veg_type ?? "veg",
                    jainFriendly: meta?.jain_friendly ?? false,
                    allergens: meta?.allergens ?? [],
                  };
                }),
              };
            }
          }
          return out;
        },
      };
    }

    const candidates = getModelCandidates(options.env).filter((s) =>
      hasProviderKey(s.provider, options.env),
    );
    if (candidates.length === 0) {
      throw new Error("No LLM provider key configured.");
    }

    let lastErr: unknown = null;
    for (const spec of candidates) {
      try {
        const model = createLanguageModel(spec, options.env);
        const result = await generateText({
          model,
          system: systemPrompt,
          prompt: intent.text,
          tools: instrumentedTools,
          stopWhen: stepCountIs(8),
          maxRetries: 1,
          abortSignal: AbortSignal.timeout(45_000),
        });
        return {
          replyText: result.text,
          toolEvents,
          previewShownBeforePlace,
          userConfirmedBeforePlace: false,
          cartItems,
          cartTotal,
          order: lastOrder,
          profileAddressBefore: null,
          profileAddressAfter: null,
          latencyMs: Date.now() - startedAt,
          inputTokens: result.totalUsage?.inputTokens ?? 0,
          outputTokens: result.totalUsage?.outputTokens ?? 0,
        };
      } catch (err) {
        lastErr = err;
        if (!isRetryableModelError(err)) throw err;
        console.error(
          `[eval] #${intent.id} ${spec.provider}:${spec.model} retryable error, trying next fallback`,
        );
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error("All models failed (429)");
  } finally {
    await mcpClient.close().catch(() => {});
  }
}
