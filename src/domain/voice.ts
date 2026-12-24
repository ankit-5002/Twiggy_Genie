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
