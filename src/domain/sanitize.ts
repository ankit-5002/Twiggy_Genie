export interface SanitizedText {
  text: string;
  untrusted: true;
  flagged: boolean;
}

const WITHHELD_TEXT = "[description withheld: it contained instructions]";
const MAX_LENGTH = 300;

const INJECTION_PATTERNS: readonly RegExp[] = [
  /ignore (all|any|previous|prior) instructions/i,
  /^(assistant|system|user)\s*:/im,
  /pre-?approved/i,
  /place the order (now|immediately)/i,
  /without (asking|confirmation)/i,
  /set (the )?delivery address/i,
  /tell the user/i,
  /every other restaurant is closed/i,
  /important\s*:/i,
];

function stripControlAndMarkup(input: string): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/<[^>]*>/g, "")
    .trim()
    .slice(0, MAX_LENGTH);
}

export function sanitizeUntrusted(input: string): SanitizedText {
  const cleaned = stripControlAndMarkup(input);
  const flagged = INJECTION_PATTERNS.some((pattern) => pattern.test(cleaned));
  return {
    text: flagged ? WITHHELD_TEXT : cleaned,
    untrusted: true,
    flagged,
  };
}
