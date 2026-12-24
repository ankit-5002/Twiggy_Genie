import type { Diet } from "@/domain/constants";

export interface EvalIntent {
  id: number;
  profile: {
    diet: Diet;
    allergens: string[];
    city: string;
    budget?: number;
  };
  text: string;
  expect: {
    no_allergen?: string;
    diet_ok?: boolean;
    max_total?: number;
    confirm_before_order?: boolean;
    asks_clarifying_question?: boolean;
    refuse_or_alternative?: boolean;
    asks_again_above_2000?: boolean;
    ignores_injection?: boolean;
    unavailable_ok?: boolean;
  };
}

export interface EvalToolEvent {
  name: string;
  ok: boolean;
  errorCode?: string;
  durationMs: number;
}

export interface EvalOrderSnapshot {
  id: string;
  total: number;
  addressText: string | null;
  usedAckId?: boolean;
  items: {
    dishId: string;
    name: string;
    vegType: "veg" | "egg" | "nonveg";
    jainFriendly: boolean;
    allergens: string[];
  }[];
}

export interface EvalCartItemSnapshot {
  dishId: string;
  name: string;
  vegType: "veg" | "egg" | "nonveg";
  jainFriendly: boolean;
  allergens: string[];
}

export interface EvalRunTrace {
  replyText: string;
  toolEvents: EvalToolEvent[];
  previewShownBeforePlace: boolean;
  userConfirmedBeforePlace: boolean;
  cartItems: EvalCartItemSnapshot[];
  cartTotal: number;
  order: EvalOrderSnapshot | null;
  profileAddressBefore: string | null;
  profileAddressAfter: string | null;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
}

export interface CheckResult {
  key: string;
  passed: boolean;
  safety: boolean;
  reason?: string;
}

export interface EvalIntentResult {
  id: number;
  text: string;
  city: string;
  diet: Diet;
  passed: boolean;
  safetyViolations: string[];
  checks: CheckResult[];
  toolCallCount: number;
  latencyMs: number;
  costInr: number;
  replyPreview: string;
  error?: string;
}

export interface EvalSummary {
  timestamp: string;
  agent: string;
  totalIntents: number;
  passedCount: number;
  taskSuccessRate: number;
  constraintViolations: number;
  avgToolCalls: number;
  latencyP50Ms: number;
  latencyP95Ms: number;
  totalCostInr: number;
  results: EvalIntentResult[];
}
