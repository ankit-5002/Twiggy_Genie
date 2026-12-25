import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import dishManifest from "@/lib/dish-image-manifest.json";
import {
  ALL_FOOD_IMAGES,
  CRAVING_TILES,
  assignUniqueDishImages,
  getDishImage,
  toDishSlug,
} from "@/lib/food-images";

const ROOT = process.cwd();
const dishesData = JSON.parse(
  fs.readFileSync(path.join(ROOT, "data/dishes.json"), "utf8"),
) as { id: string; restaurant_id: string; name: string }[];

const VARIANT_RE = /\s*\((Regular|Large|Combo|Special)\)\s*$/i;
const baseNameOf = (name: string) => name.replace(VARIANT_RE, "").trim();

describe("dish image accuracy and uniqueness", () => {
  it("has an existing local file for every manifest, craving, and pool image", () => {
    const manifest = dishManifest as Record<string, string[]>;
    const allPaths = new Set<string>([
      ...Object.values(manifest).flat(),
      ...CRAVING_TILES.map((t) => t.image),
      ...ALL_FOOD_IMAGES,
    ]);
    const missing = [...allPaths].filter(
      (p) => !fs.existsSync(path.join(ROOT, "public", p.replace(/^\/+/, ""))),
    );
    expect(missing).toEqual([]);
  });

  it("maps every one of the 46 base dish names to its own exact manifest slug", () => {
    const manifest = dishManifest as Record<string, string[]>;
    const uniqueBases = [...new Set(dishesData.map((d) => baseNameOf(d.name)))].sort();
    expect(uniqueBases.length).toBe(46);

    for (const base of uniqueBases) {
      const slug = toDishSlug(base);
      const pool = manifest[slug];
      expect(pool, `Missing manifest entry for "${base}" (slug: ${slug})`).toBeDefined();
      expect(pool!.length).toBeGreaterThanOrEqual(1);
      const chosen = getDishImage(base, "test-id");
      expect(pool).toContain(chosen);
    }
  });

  it("gives distinct images to every duplicate exact-name dish inside all 120 restaurants", () => {
    const byRest = new Map<string, { id: string; base_name: string; name: string }[]>();
    for (const d of dishesData) {
      const list = byRest.get(d.restaurant_id) ?? [];
      list.push({ id: d.id, base_name: baseNameOf(d.name), name: d.name });
      byRest.set(d.restaurant_id, list);
    }

    const collisions: string[] = [];
    for (const [restId, menu] of byRest.entries()) {
      const assigned = assignUniqueDishImages(menu);
      const seenByName = new Map<string, Set<string>>();
      for (const dish of menu) {
        const img = assigned.get(dish.id)!;
        const set = seenByName.get(dish.name) ?? new Set<string>();
        if (set.has(img)) {
          collisions.push(`${restId} / ${dish.name} / ${dish.id} -> ${img}`);
        }
        set.add(img);
        seenByName.set(dish.name, set);
      }
    }

    expect(collisions).toEqual([]);
  });
});
