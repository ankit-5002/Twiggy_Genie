import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildSeedData,
  parseDishName,
  verifySeedData,
  type RawDish,
  type RawRestaurant,
} from "@/db/seed-helpers";

describe("seed helpers and real dataset checks", () => {
  it("parses variant suffixes accurately", () => {
    expect(parseDishName("Aloo Paratha (Large)")).toEqual({
      baseName: "Aloo Paratha",
      variant: "Large",
      category: "Breakfast and tiffin",
    });
    expect(parseDishName("Veg Thali (Coastal)")).toEqual({
      baseName: "Veg Thali (Coastal)",
      variant: null,
      category: "Curries and mains",
    });
    expect(parseDishName("Unknown Mystery Dish")).toEqual({
      baseName: "Unknown Mystery Dish",
      variant: null,
      category: "Other",
    });
  });

  it("passes every backend schema seed check on data/*.json", () => {
    const dataDir = path.resolve(process.cwd(), "data");
    const rawRestaurants = JSON.parse(
      fs.readFileSync(path.join(dataDir, "restaurants.json"), "utf8"),
    ) as RawRestaurant[];
    const rawDishes = JSON.parse(
      fs.readFileSync(path.join(dataDir, "dishes.json"), "utf8"),
    ) as RawDish[];

    const { cityRows, restaurantRows, dishRows } = buildSeedData(
      rawRestaurants,
      rawDishes,
    );
    expect(verifySeedData(cityRows, restaurantRows, dishRows)).toEqual([]);
  });
});
