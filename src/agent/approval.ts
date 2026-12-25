export type ExplicitGenieAction =
  | "approve_place_order"
  | "approve_cancel_order"
  | undefined;

export interface SimpleUiMessage {
  role: string;
  parts?: Array<{
    type: string;
    text?: string;
    toolName?: string;
    state?: string;
    output?: unknown;
  }>;
}

const CONFIRM_PLACE_PATTERNS: readonly RegExp[] = [
  /^\s*(yes|yep|yeah|yup|haan|ha|han|ji|ok|okay|sure|confirm|confirmed|go ahead|place it|place order|place the order|yes place it|yes,?\s*place (it|the order|order)|haan\s*(place|order|kar do|kardo)|theek hai,?\s*(place|order|kar do|kardo))\s*[.!]?\s*$/i,
];

const NEGATION_PATTERNS: readonly RegExp[] = [
  /\b(no|nope|not yet|don't|dont|cancel|wait|change|nahi|mat|ruko|hold)\b/i,
];

const CONFIRM_CANCEL_PATTERNS: readonly RegExp[] = [
  /\b(cancel|cancel it|cancel order|cancel my order|yes cancel|haan cancel)\b/i,
];

export function isExplicitConfirmation(text: string): boolean {
  const cleaned = text.trim();
  if (!cleaned) return false;
  if (NEGATION_PATTERNS.some((re) => re.test(cleaned))) return false;
  return CONFIRM_PLACE_PATTERNS.some((re) => re.test(cleaned));
}

export function isExplicitCancelConfirmation(text: string): boolean {
  const cleaned = text.trim();
  if (!cleaned) return false;
  if (/\b(don't|dont|do not|not|never|mat|nahi)\b/i.test(cleaned)) return false;
  return CONFIRM_CANCEL_PATTERNS.some((re) => re.test(cleaned));
}

export function extractMessageText(message: SimpleUiMessage | undefined): string {
  if (!message?.parts) return "";
  return message.parts
    .filter((p) => p.type === "text" && typeof p.text === "string")
    .map((p) => p.text!)
    .join(" ")
    .trim();
}

export function hasPreviewInPreviousAssistantTurn(
  messages: readonly SimpleUiMessage[],
): boolean {
  // Look backwards for the most recent assistant message before the latest user message
  let skippedLatestUser = false;
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i]!;
    if (!skippedLatestUser && msg.role === "user") {
      skippedLatestUser = true;
      continue;
    }
    if (msg.role === "assistant") {
      const parts = msg.parts ?? [];
      return parts.some(
        (p) =>
          (p.type === "tool-preview_order" ||
            (p.type === "dynamic-tool" && p.toolName === "preview_order") ||
            (p.type === "tool-invocation" && p.toolName === "preview_order")) &&
          p.state !== "output-error",
      );
    }
  }
  return false;
}

export function didPreviousAssistantAskToCancel(
  messages: readonly SimpleUiMessage[],
): boolean {
  let skippedLatestUser = false;
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i]!;
    if (!skippedLatestUser && msg.role === "user") {
      skippedLatestUser = true;
      continue;
    }
    if (msg.role === "assistant") {
      const text = extractMessageText(msg);
      return /\bcancel/i.test(text) && text.includes("?");
    }
  }
  return false;
}

export function canExecuteOrderTool(options: {
  toolName: string;
  messages: readonly SimpleUiMessage[];
  latestUserText: string;
  explicitAction?: ExplicitGenieAction;
}): { allowed: boolean; reason?: string } {
  if (options.toolName === "place_order") {
    if (options.explicitAction === "approve_place_order") {
      return { allowed: true };
    }
    const hadPreview = hasPreviewInPreviousAssistantTurn(options.messages);
    const confirmed = isExplicitConfirmation(options.latestUserText);
    if (!hadPreview) {
      return {
        allowed: false,
        reason:
          "Refused in code: call preview_order first and show the full bill, ETA, and address to the customer before placing.",
      };
    }
    if (!confirmed) {
      return {
        allowed: false,
        reason:
          "Refused in code: wait for the customer to explicitly tap 'Place order' or reply 'yes' to the preview before calling place_order.",
      };
    }
    return { allowed: true };
  }

  if (options.toolName === "cancel_order") {
    if (options.explicitAction === "approve_cancel_order") {
      return { allowed: true };
    }
    const askedToCancel = didPreviousAssistantAskToCancel(options.messages);
    const repliedYesOrCancel =
      isExplicitConfirmation(options.latestUserText) ||
      isExplicitCancelConfirmation(options.latestUserText);
    if (askedToCancel && repliedYesOrCancel) {
      return { allowed: true };
    }
    if (!askedToCancel) {
      return {
        allowed: false,
        reason:
          "Refused in code: ask the customer once to confirm cancelling this specific order before calling cancel_order.",
      };
    }
    return {
      allowed: false,
      reason:
        "Refused in code: wait for the customer to reply 'yes' or 'cancel' to confirm cancellation.",
    };
  }

  return { allowed: true };
}
