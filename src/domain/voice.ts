/**
 * Extracts whole-rupee amounts mentioned in text (e.g. "₹293", "Rs. 1,250", "INR 400").
 */
export function extractRupeeAmounts(text: string): number[] {
  const matches: number[] = [];
  const re = /(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const cleaned = m[1]!.replace(/,/g, "");
    const num = Math.round(Number.parseFloat(cleaned));
    if (Number.isFinite(num) && num >= 0) {
      matches.push(num);
    }
  }
  return matches;
}

/**
 * Verifies every rupee amount spoken in a TTS summary exists in the allowed
 * tool-result amounts. Prevents hallucinated prices from being spoken aloud.
 */
export function verifySpeechAmounts(
  summary: string,
  allowedAmounts: readonly number[],
): { ok: boolean; unverified: number[] } {
  const mentioned = extractRupeeAmounts(summary);
  if (mentioned.length === 0) return { ok: true, unverified: [] };
  const allowedSet = new Set(allowedAmounts.map((n) => Math.round(n)));
  const unverified = mentioned.filter((n) => !allowedSet.has(n));
  return { ok: unverified.length === 0, unverified };
}

/**
 * Strips codec parameters (e.g. "audio/webm;codecs=opus" -> "audio/webm")
 * and returns a clean MIME type + matching filename for Sarvam STT uploads.
 */
export function normalizeAudioMime(rawMime: string | null | undefined): {
  mimeType: string;
  filename: string;
} {
  const base = (rawMime ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
  switch (base) {
    case "audio/mp4":
    case "audio/x-m4a":
    case "audio/m4a":
      return { mimeType: "audio/mp4", filename: "voice.mp4" };
    case "audio/ogg":
      return { mimeType: "audio/ogg", filename: "voice.ogg" };
    case "audio/wav":
    case "audio/x-wav":
    case "audio/wave":
      return { mimeType: "audio/wav", filename: "voice.wav" };
    case "audio/mpeg":
    case "audio/mp3":
      return { mimeType: "audio/mpeg", filename: "voice.mp3" };
    case "audio/aac":
      return { mimeType: "audio/aac", filename: "voice.aac" };
    case "audio/flac":
      return { mimeType: "audio/flac", filename: "voice.flac" };
    case "audio/webm":
    default:
      return { mimeType: "audio/webm", filename: "voice.webm" };
  }
}

export function formatTextForSpeech(text: string): string {
  return (
    text
      // Break up "<restaurant number> (₹<price>)" so TTS pauses clearly and never merges the two numbers.
      .replace(/(\d+)\s*\(\s*₹\s*([\d,]+)\s*\)/g, "$1, for $2 rupees.")
      // Convert remaining "(₹<price>)" parentheticals cleanly.
      .replace(/\(\s*₹\s*([\d,]+)\s*\)/g, ", for $1 rupees")
      // Convert standalone "₹272" to "272 rupees" for natural Indian TTS reading.
      .replace(/₹\s*([\d,]+)/g, "$1 rupees")
      // Clean up accidental double punctuation / whitespace.
      .replace(/\.\s*\./g, ".")
      .replace(/\s{2,}/g, " ")
      .trim()
  );
}

export function buildFallbackSpeechSummary(options: {
  itemCount?: number;
  totalRupees?: number;
  warnings?: readonly string[];
}): string {
  if (
    typeof options.itemCount === "number" &&
    options.itemCount > 0 &&
    typeof options.totalRupees === "number"
  ) {
    const warning = options.warnings?.[0] ? ` Note: ${options.warnings[0]}.` : "";
    return `Your cart has ${options.itemCount} item${options.itemCount === 1 ? "" : "s"}, total ₹${Math.round(options.totalRupees)}.${warning} Please check the screen to continue.`;
  }
  if (options.warnings?.[0]) {
    return `${options.warnings[0]}. Please check the screen for details.`;
  }
  return "I have updated the results on your screen.";
}
