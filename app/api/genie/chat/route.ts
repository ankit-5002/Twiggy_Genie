import { createMCPClient } from "@ai-sdk/mcp";
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
  tool,
  type ToolSet,
  type UIMessage,
  type UIMessageChunk,
} from "ai";
import { z } from "zod";
import {
  canExecuteOrderTool,
  extractMessageText,
  type ExplicitGenieAction,
  type SimpleUiMessage,
} from "@/agent/approval";
import { getCustomerUsualsSummary } from "@/agent/memory";
import {
  createLanguageModel,
  getModelCandidates,
  hasProviderKey,
  isRetryableModelError,
} from "@/agent/model";
import { buildSystemPrompt } from "@/agent/prompt";
import { suggestionContext } from "@/domain/suggestions";
import { getDb } from "@/db/client";
import { jsonError } from "@/lib/api-error";
import { getAuth } from "@/lib/auth";
import { isSameOrigin, requireSessionCaller } from "@/lib/caller";
import { getConfig } from "@/lib/config";
import { createGroupOrderFromCart } from "@/services/groups";
import { ensureProfile } from "@/services/profile";
import { checkRateLimit } from "@/services/rate-limit";
import { createToken } from "@/services/tokens";
import { getCityWeather } from "@/services/weather";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const chatBodySchema = z.object({
  id: z.string().optional(),
  messages: z.array(z.any()),
  action: z
    .enum(["approve_place_order", "approve_cancel_order"])
    .optional(),
});

function resolveMcpUrl(request: Request, appUrl: string): string {
  try {
    const reqOrigin = new URL(request.url).origin;
    if (reqOrigin.startsWith("http://localhost") || reqOrigin.startsWith("http://127.0.0.1")) {
      return `${reqOrigin}/mcp`;
    }
  } catch {
    // fallback to APP_URL
  }
  return `${appUrl.replace(/\/+$/, "")}/mcp`;
}

function wrapGatedTools(
  rawTools: ToolSet,
  messages: readonly SimpleUiMessage[],
  latestUserText: string,
  explicitAction: ExplicitGenieAction,
): ToolSet {
  const wrapped: ToolSet = { ...rawTools };

  for (const name of ["place_order", "cancel_order"] as const) {
    const toolDef = wrapped[name];
    if (!toolDef || typeof toolDef.execute !== "function") continue;
    const origExecute = toolDef.execute;
    wrapped[name] = {
      ...toolDef,
      execute: async (input, options) => {
        const check = canExecuteOrderTool({
          toolName: name,
          messages,
          latestUserText,
          explicitAction,
        });
        if (!check.allowed) {
          return {
            isError: true,
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  error: {
                    code: "CONFIRMATION_REQUIRED",
                    message: check.reason,
                  },
                }),
              },
            ],
          };
        }
        return origExecute(input, options);
      },
    };
  }

  return wrapped;
}

export async function POST(request: Request): Promise<Response> {
  if (!isSameOrigin(request)) {
    return jsonError(403, "INVALID_ORIGIN", "Cross-origin requests are not allowed.");
  }

  const auth = await requireSessionCaller(request);
  if (auth.response) return auth.response;

  const db = getDb();
  const cfg = getConfig();

  const limit = await checkRateLimit(db, {
    key: `genie:${auth.caller.userId}`,
    limit: 30,
    windowSeconds: 60,
  });
  if (!limit.allowed) {
    return jsonError(
      429,
      "RATE_LIMITED",
      "Genie is busy right now. Please try again in a moment.",
      { retry_after_seconds: limit.retryAfterSeconds },
      { "Retry-After": String(limit.retryAfterSeconds) },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return jsonError(400, "VALIDATION_ERROR", "Request body must be valid JSON.");
  }

  const parsed = chatBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return jsonError(400, "VALIDATION_ERROR", "Invalid chat payload.");
  }

  const uiMessages = parsed.data.messages as UIMessage[];
  const simpleMessages = uiMessages as unknown as SimpleUiMessage[];
  const latestUserMsg = [...simpleMessages].reverse().find((m) => m.role === "user");
  const latestUserText = extractMessageText(latestUserMsg);

  const profile = await ensureProfile(db, auth.caller.userId);
  if (!profile.onboardedAt || !profile.city || !profile.diet) {
    return jsonError(
      400,
      "VALIDATION_ERROR",
      "Please complete your profile before chatting with Genie.",
    );
  }

  const [usualsLine, weather] = await Promise.all([
    getCustomerUsualsSummary(db, auth.caller.userId),
    getCityWeather(profile.city),
  ]);
  const weatherCtx = suggestionContext(new Date(), weather);
  const systemPrompt = buildSystemPrompt({
    profile,
    usualsLine,
    weatherLine: weatherCtx.contextLine,
  });

  const candidates = getModelCandidates(cfg).filter((s) =>
    hasProviderKey(s.provider, cfg),
  );
  if (candidates.length === 0) {
    return jsonError(
      503,
      "RATE_LIMITED",
      "Genie is busy right now. Please try again in a moment.",
    );
  }

  // Mint short-lived 15-minute session token so Genie acts as a normal MCP client
  const sessionToken = await createToken(db, auth.caller.userId, {
    kind: "session",
    label: "genie-chat",
  });

  const mcpUrl = resolveMcpUrl(request, cfg.APP_URL);
  let mcpClient: Awaited<ReturnType<typeof createMCPClient>> | null = null;

  try {
    mcpClient = await createMCPClient({
      transport: {
        type: "http",
        url: mcpUrl,
        headers: {
          Authorization: `Bearer ${sessionToken.token}`,
        },
        redirect: "error",
      },
    });

    const sessionInfo = await getAuth().api.getSession({ headers: request.headers });
    const hostName = sessionInfo?.user?.name ?? "Host";
    const reqOrigin = (() => {
      try {
        return new URL(request.url).origin;
      } catch {
        return cfg.APP_URL.replace(/\/+$/, "");
      }
    })();

    const rawTools = (await mcpClient.tools()) as ToolSet;
    const mcpTools = wrapGatedTools(
      rawTools,
      simpleMessages,
      latestUserText,
      parsed.data.action,
    );
    // Genie-only local tool (keeps /mcp strictly at 9 tools)
    const tools: ToolSet = {
      ...mcpTools,
      create_group_order: tool({
        description:
          "Create a shareable 3-hour group order link so friends can add their own dishes (checked against their own diet/allergens). Automatically uses the current cart's restaurant and copies the host's cart items into the group.",
        inputSchema: z.object({
          restaurant_id: z
            .string()
            .trim()
            .min(1)
            .optional()
            .describe("Optional restaurant ID (e.g. R001). Omit to use the current cart's restaurant."),
        }),
        execute: async ({ restaurant_id }) => {
          const created = await createGroupOrderFromCart(
            db,
            auth.caller.userId,
            hostName,
            restaurant_id,
          );
          return {
            group_id: created.group_id,
            restaurant_id: created.restaurant_id,
            restaurant_name: created.restaurant_name,
            share_path: created.share_path,
            share_url: `${reqOrigin}${created.share_path}`,
            copied_item_count: created.copied_item_count,
            expires_at: created.expires_at,
          };
        },
      }),
    };
    const modelMessages = await convertToModelMessages(uiMessages);

    let lastError: unknown = null;
    for (const spec of candidates) {
      let streamError: unknown = null;
      try {
        const model = createLanguageModel(spec, cfg);
        const result = streamText({
          model,
          system: systemPrompt,
          messages: modelMessages,
          tools,
          stopWhen: stepCountIs(8),
          maxRetries: 0,
          onError: ({ error }) => {
            streamError = error;
          },
        });

        const uiStream = result.toUIMessageStream();
        const reader = uiStream.getReader();
        const buffered: UIMessageChunk[] = [];
        let candidateFailed = false;
        let streamDone = false;

        // Peek until the first content chunk (text/tool) so async 429/quota
        // errors from the primary model trigger fallback seamlessly.
        while (true) {
          const next = await reader.read();
          if (next.done) {
            streamDone = true;
            break;
          }
          const chunk = next.value;
          if (chunk.type === "error") {
            const errCandidate = streamError ?? new Error(chunk.errorText);
            if (isRetryableModelError(errCandidate)) {
              lastError = errCandidate;
              candidateFailed = true;
              console.warn(
                JSON.stringify({
                  level: "warn",
                  event: "genie_model_fallback",
                  provider: spec.provider,
                  model: spec.model,
                }),
              );
              await reader.cancel().catch(() => {});
              break;
            }
            buffered.push(chunk);
            break;
          }
          buffered.push(chunk);
          if (
            chunk.type === "text-delta" ||
            chunk.type === "tool-input-start" ||
            chunk.type === "tool-input-available" ||
            chunk.type === "reasoning-delta" ||
            chunk.type === "finish"
          ) {
            break;
          }
        }

        if (candidateFailed) {
          continue;
        }

        const activeClient = mcpClient;
        mcpClient = null;
        const replayStream = new ReadableStream<UIMessageChunk>({
          async start(controller) {
            try {
              for (const chunk of buffered) {
                controller.enqueue(chunk);
              }
              if (!streamDone) {
                while (true) {
                  const next = await reader.read();
                  if (next.done) break;
                  controller.enqueue(next.value);
                }
              }
              controller.close();
            } catch (streamErr) {
              controller.error(streamErr);
            } finally {
              if (activeClient) {
                await activeClient.close().catch(() => {});
              }
            }
          },
          async cancel() {
            await reader.cancel().catch(() => {});
            if (activeClient) {
              await activeClient.close().catch(() => {});
            }
          },
        });

        return createUIMessageStreamResponse({ stream: replayStream });
      } catch (err) {
        lastError = err;
        if (!isRetryableModelError(err)) {
          throw err;
        }
        console.warn(
          JSON.stringify({
            level: "warn",
            event: "genie_model_fallback",
            provider: spec.provider,
            model: spec.model,
          }),
        );
      }
    }

    console.error(
      JSON.stringify({
        level: "error",
        event: "genie_models_exhausted",
        name: lastError instanceof Error ? lastError.name : "Exhausted",
      }),
    );
    if (mcpClient) {
      await mcpClient.close().catch(() => {});
      mcpClient = null;
    }
    return jsonError(
      429,
      "RATE_LIMITED",
      "All AI model limits are exceeded right now. Please try again in a moment.",
    );
  } catch (err) {
    if (mcpClient) {
      await mcpClient.close().catch(() => {});
      mcpClient = null;
    }
    console.error(
      JSON.stringify({
        level: "error",
        event: "genie_chat_error",
        name: err instanceof Error ? err.name : "UnknownError",
      }),
    );
    return jsonError(
      500,
      "INTERNAL_ERROR",
      "Genie ran into a problem. Your cart was not changed. Please try again.",
    );
  }
}
