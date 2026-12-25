import { z } from "zod";
import { getDb } from "@/db/client";
import {
  buildFallbackSpeechSummary,
  formatTextForSpeech,
  verifySpeechAmounts,
} from "@/domain/voice";
import { jsonError } from "@/lib/api-error";
import { isSameOrigin, requireSessionCaller } from "@/lib/caller";
import { getConfig } from "@/lib/config";
import { checkRateLimit } from "@/services/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const ttsSchema = z
  .object({
    text: z.string().trim().min(1).max(600),
    language_code: z.enum(["en-IN", "hi-IN"]).optional(),
    allowed_amounts: z.array(z.number()).optional(),
    fallback_item_count: z.number().int().min(0).optional(),
    fallback_total: z.number().int().min(0).optional(),
    fallback_warnings: z.array(z.string()).optional(),
  })
  .strict();

export async function POST(request: Request): Promise<Response> {
  if (!isSameOrigin(request)) {
    return jsonError(403, "INVALID_ORIGIN", "Cross-origin requests are not allowed.");
  }

  const auth = await requireSessionCaller(request);
  if (auth.response) return auth.response;

  const cfg = getConfig();
  if (!cfg.SARVAM_API_KEY) {
    return jsonError(503, "VOICE_UNAVAILABLE", "Voice unavailable.");
  }

  const db = getDb();
  const limit = await checkRateLimit(db, {
    key: `tts:${auth.caller.userId}`,
    limit: 30,
    windowSeconds: 60,
  });
  if (!limit.allowed) {
    return jsonError(
      429,
      "RATE_LIMITED",
      "Voice is busy right now.",
      { retry_after_seconds: limit.retryAfterSeconds },
      { "Retry-After": String(limit.retryAfterSeconds) },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "VALIDATION_ERROR", "Request body must be valid JSON.");
  }

  const parsed = ttsSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(400, "VALIDATION_ERROR", "Invalid speech request.");
  }

  let spokenText = parsed.data.text;
  let usedFallback = false;

  // Enforce TRD guardrail: never speak a rupee amount not backed by tool results.
  if (parsed.data.allowed_amounts) {
    const check = verifySpeechAmounts(spokenText, parsed.data.allowed_amounts);
    if (!check.ok) {
      spokenText = buildFallbackSpeechSummary({
        itemCount: parsed.data.fallback_item_count,
        totalRupees: parsed.data.fallback_total,
        warnings: parsed.data.fallback_warnings,
      });
      usedFallback = true;
    }
  }

  const model = cfg.SARVAM_TTS_MODEL ?? "bulbul:v3";
  const speaker =
    cfg.SARVAM_TTS_SPEAKER ??
    (model === "bulbul:v4-flash" ? "simran_en_customer" : "shubh");
  const hasDevanagari = /[\u0900-\u097F]/.test(spokenText);
  const languageCode = parsed.data.language_code ?? (hasDevanagari ? "hi-IN" : "en-IN");

  const ttsInput = formatTextForSpeech(spokenText);

  try {
    const res = await fetch("https://api.sarvam.ai/text-to-speech", {
      method: "POST",
      headers: {
        "api-subscription-key": cfg.SARVAM_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        text: ttsInput,
        language_code: languageCode,
        model,
        speaker,
        pace: 1.0,
        speech_sample_rate: 22050,
        output_audio_codec: "mp3",
      }),
      signal: AbortSignal.timeout(20_000),
    });

    if (!res.ok) {
      console.error(
        JSON.stringify({
          level: "error",
          event: "sarvam_tts_error",
          status: res.status,
          model,
        }),
      );
      return jsonError(502, "VOICE_UNAVAILABLE", "Voice unavailable.");
    }

    const data = (await res.json()) as { audios?: string[] };
    const audio = data.audios?.[0];
    if (!audio) {
      return jsonError(502, "VOICE_UNAVAILABLE", "Voice unavailable.");
    }

    return Response.json({
      audio_base64: audio,
      mime_type: "audio/mpeg",
      spoken_text: spokenText,
      used_fallback: usedFallback,
    });
  } catch (err) {
    console.error(
      JSON.stringify({
        level: "error",
        event: "sarvam_tts_exception",
        name: err instanceof Error ? err.name : "UnknownError",
      }),
    );
    return jsonError(502, "VOICE_UNAVAILABLE", "Voice unavailable.");
  }
}
