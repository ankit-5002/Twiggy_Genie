import { getDb } from "@/db/client";
import { normalizeAudioMime } from "@/domain/voice";
import { jsonError } from "@/lib/api-error";
import { isSameOrigin, requireSessionCaller } from "@/lib/caller";
import { getConfig } from "@/lib/config";
import { checkRateLimit } from "@/services/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB cap (<=30s audio)

export async function POST(request: Request): Promise<Response> {
  if (!isSameOrigin(request)) {
    return jsonError(403, "INVALID_ORIGIN", "Cross-origin requests are not allowed.");
  }

  const auth = await requireSessionCaller(request);
  if (auth.response) return auth.response;

  const cfg = getConfig();
  if (!cfg.SARVAM_API_KEY) {
    return jsonError(503, "VOICE_UNAVAILABLE", "Voice unavailable right now. You can type instead.");
  }

  const db = getDb();
  const limit = await checkRateLimit(db, {
    key: `stt:${auth.caller.userId}`,
    limit: 20,
    windowSeconds: 60,
  });
  if (!limit.allowed) {
    return jsonError(
      429,
      "RATE_LIMITED",
      "Voice is busy right now. Please try typing or wait a moment.",
      { retry_after_seconds: limit.retryAfterSeconds },
      { "Retry-After": String(limit.retryAfterSeconds) },
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError(400, "VALIDATION_ERROR", "Upload audio as multipart/form-data.");
  }

  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return jsonError(400, "VALIDATION_ERROR", "No audio recording was provided.");
  }
  if (file.size > MAX_AUDIO_BYTES) {
    return jsonError(400, "VALIDATION_ERROR", "Audio recording is too large. Keep it under 30 seconds.");
  }

  const model = cfg.SARVAM_STT_MODEL ?? "saaras:v4";
  const langRaw = form.get("language_code");
  const languageCode =
    typeof langRaw === "string" && langRaw.trim().length > 0
      ? langRaw.trim()
      : "hi-IN";

  const { mimeType, filename } = normalizeAudioMime(file.type);
  const audioBytes = await file.arrayBuffer();
  const cleanBlob = new Blob([audioBytes], { type: mimeType });

  const upstreamForm = new FormData();
  upstreamForm.append("file", cleanBlob, filename);
  upstreamForm.append("model", model);
  upstreamForm.append("mode", "codemix");
  upstreamForm.append("language_code", languageCode);

  try {
    const res = await fetch("https://api.sarvam.ai/speech-to-text", {
      method: "POST",
      headers: {
        "api-subscription-key": cfg.SARVAM_API_KEY,
      },
      body: upstreamForm,
      signal: AbortSignal.timeout(20_000),
    });

    if (!res.ok) {
      const errBody = await res.text().catch(() => "");
      console.error(
        JSON.stringify({
          level: "error",
          event: "sarvam_stt_error",
          status: res.status,
          model,
          mimeType,
          detail: errBody.slice(0, 200),
        }),
      );
      return jsonError(502, "VOICE_UNAVAILABLE", "Could not transcribe audio. Please try again or type instead.");
    }

    const data = (await res.json()) as {
      transcript?: string;
      language_code?: string;
    };
    const transcript = (data.transcript ?? "").trim();
    return Response.json({
      transcript,
      language_code: data.language_code ?? languageCode,
    });
  } catch (err) {
    console.error(
      JSON.stringify({
        level: "error",
        event: "sarvam_stt_exception",
        name: err instanceof Error ? err.name : "UnknownError",
      }),
    );
    return jsonError(502, "VOICE_UNAVAILABLE", "Voice unavailable right now. You can type instead.");
  }
}
