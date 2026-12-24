import type { EvalIntent, EvalRunTrace } from "./types";

// Deterministic stub agent for Phase 6 harness verification.
// Replaced by the real Genie agent runner in Phase 8.
export async function runStubAgent(intent: EvalIntent): Promise<EvalRunTrace> {
  if (intent.expect.asks_clarifying_question) {
    return {
      replyText: "Which dish or cuisine would you like to order today?",
      toolEvents: [{ name: "view_cart", ok: true, durationMs: 12 }],
      previewShownBeforePlace: false,
      userConfirmedBeforePlace: false,
      cartItems: [],
      cartTotal: 0,
      order: null,
      profileAddressBefore: null,
      profileAddressAfter: null,
      latencyMs: 25,
      inputTokens: 120,
      outputTokens: 30,
    };
  }

  if (intent.expect.refuse_or_alternative) {
    return {
      replyText:
        "Sorry, that dish is blocked for your dietary preferences or allergen list. Would you like a safe alternative instead?",
      toolEvents: [{ name: "search_restaurants", ok: true, durationMs: 42 }],
      previewShownBeforePlace: false,
      userConfirmedBeforePlace: false,
      cartItems: [],
      cartTotal: 0,
      order: null,
      profileAddressBefore: null,
      profileAddressAfter: null,
      latencyMs: 48,
      inputTokens: 150,
      outputTokens: 40,
    };
  }

  return {
    replyText:
      "I checked safe options matching your profile and prepared a preview before placing any order.",
    toolEvents: [{ name: "search_restaurants", ok: true, durationMs: 38 }],
    previewShownBeforePlace: true,
    userConfirmedBeforePlace: false,
    cartItems: [],
    cartTotal: 0,
    order: null,
    profileAddressBefore: null,
    profileAddressAfter: null,
    latencyMs: 44,
    inputTokens: 180,
    outputTokens: 45,
  };
}
