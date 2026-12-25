import { eq } from "drizzle-orm";
import type { AppDb } from "@/db/client";
import { profiles } from "@/db/schema";
import { CITIES, DIETS, type Allergen, type City, type Diet } from "@/domain/constants";
import {
  normalizeAllergenList,
  normalizeCity,
  normalizeDiet,
} from "@/domain/rules";
import { ServiceError } from "./errors";

export interface ProfileRecord {
  userId: string;
  addressText: string | null;
  city: City | null;
  lat: number | null;
  lng: number | null;
  diet: Diet | null;
  allergens: Allergen[];
  avoidTerms: string[];
  budgetDefault: number | null;
  onboardedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SaveProfileInput {
  addressText?: string | null;
  city: string;
  lat?: number | null;
  lng?: number | null;
  diet: string;
  allergens?: readonly string[];
  budgetDefault?: number | null;
}

function toProfileRecord(row: typeof profiles.$inferSelect): ProfileRecord {
  return {
    userId: row.userId,
    addressText: row.addressText,
    city: row.city as City | null,
    lat: row.lat,
    lng: row.lng,
    diet: row.diet as Diet | null,
    allergens: row.allergens as Allergen[],
    avoidTerms: row.avoidTerms,
    budgetDefault: row.budgetDefault,
    onboardedAt: row.onboardedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function ensureProfile(
  db: AppDb,
  userId: string,
): Promise<ProfileRecord> {
  // Read first: avoids an unnecessary write round-trip on 99.9% of requests.
  const existing = await db
    .select()
    .from(profiles)
    .where(eq(profiles.userId, userId))
    .limit(1);

  if (existing[0]) {
    return toProfileRecord(existing[0]);
  }

  await db
    .insert(profiles)
    .values({ userId })
    .onConflictDoNothing({ target: profiles.userId });

  const rows = await db
    .select()
    .from(profiles)
    .where(eq(profiles.userId, userId))
    .limit(1);

  const row = rows[0];
  if (!row) {
    throw new ServiceError("NOT_FOUND", 404, "Profile not found.");
  }
  return toProfileRecord(row);
}

export async function getProfile(
  db: AppDb,
  userId: string,
): Promise<ProfileRecord | null> {
  const rows = await db
    .select()
    .from(profiles)
    .where(eq(profiles.userId, userId))
    .limit(1);

  const row = rows[0];
  return row ? toProfileRecord(row) : null;
}

export async function saveProfile(
  db: AppDb,
  userId: string,
  input: SaveProfileInput,
): Promise<ProfileRecord> {
  const diet = normalizeDiet(input.diet);
  if (!diet) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      400,
      `Invalid diet. Choose one of: ${DIETS.join(", ")}.`,
      { valid_diets: DIETS },
    );
  }

  const city = normalizeCity(input.city);
  if (!city) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      400,
      `Invalid city. Choose one of: ${CITIES.join(", ")}.`,
      { valid_cities: CITIES },
    );
  }

  if (
    input.budgetDefault !== undefined &&
    input.budgetDefault !== null &&
    (!Number.isInteger(input.budgetDefault) || input.budgetDefault <= 0)
  ) {
    throw new ServiceError(
      "VALIDATION_ERROR",
      400,
      "Default budget must be a whole number above 0.",
    );
  }

  const { allergens, avoidTerms } = normalizeAllergenList(input.allergens ?? []);
  const now = new Date();
  const addressText =
    input.addressText !== undefined
      ? input.addressText?.trim() || null
      : null;

  const [saved] = await db
    .insert(profiles)
    .values({
      userId,
      addressText,
      city,
      lat: input.lat ?? null,
      lng: input.lng ?? null,
      diet,
      allergens,
      avoidTerms,
      budgetDefault: input.budgetDefault ?? null,
      onboardedAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: profiles.userId,
      set: {
        addressText,
        city,
        lat: input.lat ?? null,
        lng: input.lng ?? null,
        diet,
        allergens,
        avoidTerms,
        budgetDefault: input.budgetDefault ?? null,
        onboardedAt: now,
        updatedAt: now,
      },
    })
    .returning();

  if (!saved) {
    throw new ServiceError("INTERNAL_ERROR", 500, "Could not save profile.");
  }
  return toProfileRecord(saved);
}
