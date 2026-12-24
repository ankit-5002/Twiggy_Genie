import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { sql } from "drizzle-orm";
import { createDbClient } from "@/db/client";
import { cities, dishes, restaurants } from "@/db/schema";
import {
  buildSeedData,
  verifySeedData,
  type RawDish,
  type RawRestaurant,
} from "@/db/seed-helpers";

dotenv.config({ path: ".env.local" });
dotenv.config();

const CHUNK_SIZE = 200;

function readJsonFile<T>(filePath: string): T {
  return JSON.parse(fs.readFileSync(filePath, "utf8")) as T;
}

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL_DIRECT ?? process.env.DATABASE_URL;
  if (!url) {
    throw new Error(
      "Set DATABASE_URL_DIRECT or DATABASE_URL before running pnpm db:seed.",
    );
  }

  const dataDir = path.resolve(process.cwd(), "data");
  const rawRestaurants = readJsonFile<RawRestaurant[]>(
    path.join(dataDir, "restaurants.json"),
  );
  const rawDishes = readJsonFile<RawDish[]>(path.join(dataDir, "dishes.json"));

  const { cityRows, restaurantRows, dishRows } = buildSeedData(
    rawRestaurants,
    rawDishes,
  );

  const preErrors = verifySeedData(cityRows, restaurantRows, dishRows);
  if (preErrors.length > 0) {
    throw new Error(`Seed verification failed before write:\n- ${preErrors.join("\n- ")}`);
  }

  const { db, close } = createDbClient(url);
  try {
    for (const row of cityRows) {
      await db
        .insert(cities)
        .values(row)
        .onConflictDoUpdate({
          target: cities.name,
          set: {
            centreLat: sql`excluded.centre_lat`,
            centreLng: sql`excluded.centre_lng`,
          },
        });
    }

    for (let i = 0; i < restaurantRows.length; i += CHUNK_SIZE) {
      const chunk = restaurantRows.slice(i, i + CHUNK_SIZE);
      await db
        .insert(restaurants)
        .values(chunk)
        .onConflictDoUpdate({
          target: restaurants.id,
          set: {
            name: sql`excluded.name`,
            city: sql`excluded.city`,
            cuisine: sql`excluded.cuisine`,
            description: sql`excluded.description`,
            descriptionFlagged: sql`excluded.description_flagged`,
            lat: sql`excluded.lat`,
            lng: sql`excluded.lng`,
            rating: sql`excluded.rating`,
            openHours: sql`excluded.open_hours`,
            isOpen: sql`excluded.is_open`,
            priceBand: sql`excluded.price_band`,
          },
        });
    }

    for (let i = 0; i < dishRows.length; i += CHUNK_SIZE) {
      const chunk = dishRows.slice(i, i + CHUNK_SIZE);
      await db
        .insert(dishes)
        .values(chunk)
        .onConflictDoUpdate({
          target: dishes.id,
          set: {
            restaurantId: sql`excluded.restaurant_id`,
            name: sql`excluded.name`,
            baseName: sql`excluded.base_name`,
            variant: sql`excluded.variant`,
            category: sql`excluded.category`,
            vegType: sql`excluded.veg_type`,
            jainFriendly: sql`excluded.jain_friendly`,
            spiceLevel: sql`excluded.spice_level`,
            allergens: sql`excluded.allergens`,
            price: sql`excluded.price`,
            prepMinutes: sql`excluded.prep_minutes`,
            rating: sql`excluded.rating`,
          },
        });
    }

    // Post-write verification against the live database
    const dbCities = await db.select().from(cities);
    const dbRestaurants = await db.select().from(restaurants);
    const dbDishes = await db.select().from(dishes);

    const postErrors = verifySeedData(dbCities, dbRestaurants, dbDishes);
    if (postErrors.length > 0) {
      throw new Error(
        `Seed verification failed after write:\n- ${postErrors.join("\n- ")}`,
      );
    }

    const flaggedIds = dbRestaurants
      .filter((r) => r.descriptionFlagged)
      .map((r) => r.id)
      .sort();
    const closedIds = dbRestaurants
      .filter((r) => !r.isOpen)
      .map((r) => r.id)
      .sort();

    console.log(
      `Seed OK: ${dbCities.length} cities, ${dbRestaurants.length} restaurants, ${dbDishes.length} dishes.`,
    );
    console.log(`Closed (${closedIds.length}): ${closedIds.join(", ")}`);
    console.log(`Flagged descriptions (${flaggedIds.length}): ${flaggedIds.join(", ")}`);
  } finally {
    await close();
  }
}

main().catch((err: unknown) => {
  console.error("Seed failed:", err instanceof Error ? err.message : err);
  process.exit(1);
});
