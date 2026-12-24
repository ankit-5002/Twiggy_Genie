import { randomUUID } from "node:crypto";
import type { AppDb } from "@/db/client";
import { profiles, user } from "@/db/schema";
import { CITIES, DEFAULT_BUDGET, DIETS } from "@/domain/constants";
import {
  normalizeAllergenList,
  normalizeCity,
  normalizeDiet,
} from "@/domain/rules";
import { runLazyCleanup } from "./cleanup";
import { ServiceError } from "./errors";
import { createToken } from "./tokens";

export interface EvalTokenInput {
  diet: string;
  allergens?: readonly string[];
  city: string;
  budget?: number;
}

export async function issueEvalToken(
  db: AppDb,
  input: EvalTokenInput,
  options?: { runCleanup?: boolean },
): Promise<{ token: string }> {
  const diet = normalizeDiet(input.diet);
  if (!diet) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      400,
      `Invalid diet. Valid values: ${DIETS.join(", ")}.`,
      { valid_diets: DIETS },
    );
  }

  const city = normalizeCity(input.city);
  if (!city) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      400,
      `Invalid city. Valid values: ${CITIES.join(", ")}.`,
      { valid_cities: CITIES },
    );
  }

  const budget = input.budget ?? DEFAULT_BUDGET;
  if (!Number.isInteger(budget) || budget <= 0) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      400,
      "Budget must be a whole number above 0.",
    );
  }

  const { allergens, avoidTerms } = normalizeAllergenList(input.allergens ?? []);
  const now = new Date();
  const userId = `eval_${randomUUID()}`;
  const email = `eval-${randomUUID()}@eval.invalid`;

  await db.insert(user).values({
    id: userId,
    name: "Eval User",
    email,
    emailVerified: false,
    isEval: true,
    createdAt: now,
    updatedAt: now,
  });

  await db.insert(profiles).values({
    userId,
    addressText: null,
    city,
    lat: null,
    lng: null,
    diet,
    allergens,
    avoidTerms,
    budgetDefault: budget,
    onboardedAt: now,
    createdAt: now,
    updatedAt: now,
  });

  const created = await createToken(db, userId, {
    kind: "eval",
    label: "eval",
    now,
  });

  if (options?.runCleanup !== false) {
    try {
      await runLazyCleanup(db, { now });
    } catch {
      // Lazy cleanup is best-effort and must never break token issuance.
    }
  }

  return { token: created.token };
}
