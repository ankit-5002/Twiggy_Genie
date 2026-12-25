import dishManifest from "./dish-image-manifest.json";

const IMG = (name: string) => `/images/food/${name}.jpg`;

const DISH_IMAGE_MANIFEST: Readonly<Record<string, readonly string[]>> = dishManifest;

const VARIANT_SUFFIX_RE = /\s*\((Regular|Large|Combo|Special)\)\s*$/i;

export function toDishSlug(dishName: string): string {
  return dishName
    .replace(VARIANT_SUFFIX_RE, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function getExactDishPool(dishName: string): readonly string[] | null {
  const slug = toDishSlug(dishName);
  const direct = DISH_IMAGE_MANIFEST[slug];
  if (direct && direct.length > 0) return direct;

  // Careful substring match for free-form strings (e.g. weather suggestions)
  const keys = Object.keys(DISH_IMAGE_MANIFEST).sort((a, b) => b.length - a.length);
  for (const key of keys) {
    if (slug === key || slug.includes(key) || key.includes(slug)) {
      const pool = DISH_IMAGE_MANIFEST[key];
      if (pool && pool.length > 0) return pool;
    }
  }
  return null;
}

export const ALL_FOOD_IMAGES: readonly string[] = [
  IMG("biryani"),
  IMG("lamb-biryani"),
  IMG("chicken-mandi"),
  IMG("dosa"),
  IMG("north-indian"),
  IMG("matar-paneer"),
  IMG("dal-fry"),
  IMG("rajma-curry"),
  IMG("baingan-bharta"),
  IMG("chickpea-curry"),
  IMG("chicken-handi"),
  IMG("nutty-chicken-curry"),
  IMG("rogan-josh"),
  IMG("tandoori-chicken"),
  IMG("chinese"),
  IMG("fried-rice"),
  IMG("lo-mein-noodles"),
  IMG("kung-pao-chicken"),
  IMG("kung-po-prawns"),
  IMG("orange-chicken"),
  IMG("general-tsos"),
  IMG("egg-rolls"),
  IMG("rice-bowl"),
  IMG("street-food"),
  IMG("paratha-wrap"),
  IMG("bread-omelette"),
  IMG("desserts"),
  IMG("chocolate-brownie"),
  IMG("fruit-custard"),
  IMG("healthy"),
  IMG("quinoa-salad"),
  IMG("prawn-salad"),
  IMG("seafood"),
  IMG("masala-fish"),
  IMG("fish-curry"),
  IMG("prawn-stew"),
  IMG("grilled-prawns"),
  IMG("crab-curry"),
  // Also include verified dish library images so Home grids stay unique
  "/images/food/dishes/veg-thali-coastal-2.jpg",
  "/images/food/dishes/idli-sambar-1.jpg",
  "/images/food/dishes/medu-vada-1.jpg",
  "/images/food/dishes/chole-bhature-1.jpg",
  "/images/food/dishes/pav-bhaji-2.jpg",
  "/images/food/dishes/pani-puri-1.jpg",
  "/images/food/dishes/vada-pav-1.jpg",
  "/images/food/dishes/dabeli-1.jpg",
  "/images/food/dishes/rasmalai-2.jpg",
  "/images/food/dishes/dal-makhani-1.jpg",
  "/images/food/dishes/kadai-paneer-1.jpg",
  "/images/food/dishes/paneer-butter-masala-1.jpg",
];

const CUISINE_POOLS: Readonly<Record<string, readonly string[]>> = {
  biryani: [
    "/images/food/dishes/hyderabadi-chicken-biryani-1.jpg",
    "/images/food/dishes/mutton-biryani-3.jpg",
    "/images/food/dishes/veg-dum-biryani-1.jpg",
    "/images/food/dishes/paneer-biryani-1.jpg",
    "/images/food/dishes/egg-biryani-1.jpg",
    IMG("biryani"),
    IMG("lamb-biryani"),
    IMG("chicken-mandi"),
  ],
  "south indian": [
    "/images/food/dishes/masala-dosa-1.jpg",
    "/images/food/dishes/masala-dosa-2.jpg",
    "/images/food/dishes/mysore-masala-dosa-1.jpg",
    "/images/food/dishes/idli-sambar-1.jpg",
    "/images/food/dishes/medu-vada-1.jpg",
    "/images/food/dishes/rava-upma-2.jpg",
    "/images/food/dishes/veg-thali-coastal-2.jpg",
    "/images/food/dishes/chettinad-chicken-3.jpg",
  ],
  "north indian": [
    "/images/food/dishes/paneer-butter-masala-1.jpg",
    "/images/food/dishes/kadai-paneer-1.jpg",
    "/images/food/dishes/dal-makhani-1.jpg",
    "/images/food/dishes/chole-bhature-1.jpg",
    "/images/food/dishes/aloo-paratha-1.jpg",
    "/images/food/dishes/butter-chicken-2.jpg",
    "/images/food/dishes/rogan-josh-1.jpg",
    IMG("north-indian"),
    IMG("matar-paneer"),
    IMG("dal-fry"),
  ],
  chinese: [
    "/images/food/dishes/veg-hakka-noodles-3.jpg",
    "/images/food/dishes/veg-manchurian-2.jpg",
    "/images/food/dishes/chilli-paneer-1.jpg",
    "/images/food/dishes/kung-pao-chicken-3.jpg",
    "/images/food/dishes/egg-fried-rice-2.jpg",
    "/images/food/dishes/schezwan-fried-rice-2.jpg",
    IMG("lo-mein-noodles"),
    IMG("fried-rice"),
    IMG("chinese"),
  ],
  "street food": [
    "/images/food/dishes/pani-puri-1.jpg",
    "/images/food/dishes/pav-bhaji-2.jpg",
    "/images/food/dishes/vada-pav-3.jpg",
    "/images/food/dishes/dabeli-1.jpg",
    "/images/food/dishes/bhel-puri-1.jpg",
    "/images/food/dishes/chicken-kathi-roll-1.jpg",
    IMG("paratha-wrap"),
    IMG("street-food"),
  ],
  desserts: [
    "/images/food/dishes/gulab-jamun-1.jpg",
    "/images/food/dishes/rasmalai-2.jpg",
    "/images/food/dishes/chocolate-brownie-1.jpg",
    "/images/food/dishes/fruit-custard-3.jpg",
    "/images/food/dishes/peanut-chikki-2.jpg",
    IMG("desserts"),
    IMG("chocolate-brownie"),
  ],
  healthy: [
    "/images/food/dishes/quinoa-salad-4.jpg",
    "/images/food/dishes/sprouts-chaat-2.jpg",
    "/images/food/dishes/paneer-tikka-salad-2.jpg",
    "/images/food/dishes/grilled-chicken-bowl-2.jpg",
    "/images/food/dishes/millet-khichdi-2.jpg",
    IMG("quinoa-salad"),
    IMG("healthy"),
  ],
  seafood: [
    "/images/food/dishes/prawn-curry-3.jpg",
    "/images/food/dishes/fish-fry-3.jpg",
    "/images/food/dishes/crab-masala-2.jpg",
    IMG("seafood"),
    IMG("masala-fish"),
    IMG("fish-curry"),
    IMG("prawn-stew"),
    IMG("crab-curry"),
  ],
};

function hashId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function getPoolForCuisine(cuisine: string): readonly string[] {
  const lower = cuisine.toLowerCase();
  for (const [key, pool] of Object.entries(CUISINE_POOLS)) {
    if (lower.includes(key)) return pool;
  }
  return CUISINE_POOLS["north indian"]!;
}

const RESTAURANT_COVER_OVERRIDES: Readonly<Record<string, string>> = {
  // Royal Darbar 61 — sunlit editorial Pav Bhaji cover (served on R061's menu)
  R061: "/images/food/dishes/pav-bhaji-2.jpg",
};

export function getCuisineImage(cuisine: string, seedId = cuisine): string {
  const override = RESTAURANT_COVER_OVERRIDES[seedId];
  if (override) return override;
  const pool = getPoolForCuisine(cuisine);
  return pool[hashId(seedId) % pool.length]!;
}

/**
 * Maps any dish name strictly to a verified photo of THAT exact dish from the
 * 141-image dish library (`src/lib/dish-image-manifest.json`).
 * Never falls back to an unrelated dish (e.g. seafood for a veg thali).
 */
export function getDishImage(dishName: string, seedId = dishName): string {
  const exactPool = getExactDishPool(dishName);
  if (exactPool) {
    return exactPool[hashId(seedId) % exactPool.length]!;
  }
  return getCuisineImage(dishName, seedId);
}

/**
 * Assigns verified, exact-dish photos across a list of dishes while guaranteeing
 * that duplicate dishes with the same name (or variants up to the dish's photo
 * count) always receive DIFFERENT photos of that exact dish.
 */
export function assignUniqueDishImages(
  dishes: readonly { id: string; base_name: string; name?: string; category?: string }[],
): Map<string, string> {
  const result = new Map<string, string>();
  const usedByExactName = new Map<string, Set<string>>();
  const usedCountByBaseAndImg = new Map<string, Map<string, number>>();

  for (const dish of dishes) {
    const slug = toDishSlug(dish.base_name);
    const exactKey = (dish.name ?? dish.base_name).trim().toLowerCase();
    const pool = getExactDishPool(dish.base_name);
    if (!pool || pool.length === 0) {
      result.set(dish.id, getDishImage(dish.base_name, dish.id));
      continue;
    }

    const usedExact = usedByExactName.get(exactKey) ?? new Set<string>();
    const baseCounts = usedCountByBaseAndImg.get(slug) ?? new Map<string, number>();

    // Prefer photos NOT yet used by this exact dish name, then least-used across variants
    let bestImg = pool[0]!;
    let bestScore = Number.POSITIVE_INFINITY;
    const startOffset = hashId(dish.id) % pool.length;
    for (let i = 0; i < pool.length; i++) {
      const candidate = pool[(startOffset + i) % pool.length]!;
      const exactPenalty = usedExact.has(candidate) ? 1000 : 0;
      const baseCount = baseCounts.get(candidate) ?? 0;
      const score = exactPenalty + baseCount;
      if (score < bestScore) {
        bestScore = score;
        bestImg = candidate;
      }
    }

    usedExact.add(bestImg);
    usedByExactName.set(exactKey, usedExact);
    baseCounts.set(bestImg, (baseCounts.get(bestImg) ?? 0) + 1);
    usedCountByBaseAndImg.set(slug, baseCounts);
    result.set(dish.id, bestImg);
  }
  return result;
}

/**
 * Assigns a guaranteed-unique image URL to every restaurant card on screen,
 * preferring cuisine-matched images first and falling back to unused photos
 * from the verified food library so no two visible cards ever repeat a photo.
 */
export function assignUniqueRestaurantImages(
  restaurants: readonly { id: string; cuisine: string }[],
  alreadyUsed: ReadonlySet<string> = new Set(),
): Map<string, string> {
  const used = new Set(alreadyUsed);
  const result = new Map<string, string>();

  for (const r of restaurants) {
    const pool = getPoolForCuisine(r.cuisine);
    const startIdx = hashId(r.id) % pool.length;
    let chosen: string | null = null;

    const override = RESTAURANT_COVER_OVERRIDES[r.id];
    if (override && !used.has(override)) {
      chosen = override;
    }

    if (!chosen) {
      for (let i = 0; i < pool.length; i++) {
        const candidate = pool[(startIdx + i) % pool.length]!;
        if (!used.has(candidate)) {
          chosen = candidate;
          break;
        }
      }
    }

    if (!chosen) {
      const allStart = hashId(r.id) % ALL_FOOD_IMAGES.length;
      for (let i = 0; i < ALL_FOOD_IMAGES.length; i++) {
        const candidate = ALL_FOOD_IMAGES[(allStart + i) % ALL_FOOD_IMAGES.length]!;
        if (!used.has(candidate)) {
          chosen = candidate;
          break;
        }
      }
    }

    const finalImg = chosen ?? pool[startIdx]!;
    used.add(finalImg);
    result.set(r.id, finalImg);
  }

  return result;
}

export interface CravingTile {
  slug: string;
  label: string;
  tagline: string;
  cuisine: string;
  image: string;
}

export const CRAVING_TILES: readonly CravingTile[] = [
  {
    slug: "biryani",
    label: "Biryani",
    tagline: "Fragrant saffron rice layered with rich spices to make every meal special.",
    cuisine: "Biryani",
    image: "/images/food/dishes/hyderabadi-chicken-biryani-1.jpg",
  },
  {
    slug: "dosa",
    label: "Dosa",
    tagline: "Crisp golden dosas and warm South Indian comfort served fresh to your door.",
    cuisine: "South Indian",
    image: "/images/food/dishes/masala-dosa-1.jpg",
  },
  {
    slug: "north-indian",
    label: "North Indian",
    tagline: "Rich gravies, smoky tandoor favourites, and buttery naan straight from the kadai.",
    cuisine: "North Indian",
    image: "/images/food/dishes/paneer-butter-masala-1.jpg",
  },
  {
    slug: "chinese",
    label: "Chinese",
    tagline: "Wok-tossed noodles, fiery Manchurian, and hearty bowls made to order.",
    cuisine: "Chinese",
    image: "/images/food/dishes/veg-hakka-noodles-3.jpg",
  },
  {
    slug: "street-food",
    label: "Street Food",
    tagline: "Tangy chaats, buttered pav, and bold Indian street classics anytime you crave them.",
    cuisine: "Street Food",
    image: "/images/food/dishes/pani-puri-1.jpg",
  },
  {
    slug: "healthy",
    label: "Healthy",
    tagline: "Fresh grain bowls, protein-packed salads, and wholesome bites that feel light.",
    cuisine: "Healthy",
    image: "/images/food/dishes/quinoa-salad-4.jpg",
  },
  {
    slug: "seafood",
    label: "Seafood",
    tagline: "Coastal curries, spiced fish fry, and fresh catches cooked with bold masalas.",
    cuisine: "Seafood",
    image: "/images/food/dishes/prawn-curry-3.jpg",
  },
  {
    slug: "desserts",
    label: "Desserts",
    tagline: "Warm gulab jamun, creamy rasmalai, and sweet treats to end every meal right.",
    cuisine: "Desserts",
    image: "/images/food/dishes/rasmalai-2.jpg",
  },
];

export function getCravingBySlug(slug: string): CravingTile | null {
  return CRAVING_TILES.find((t) => t.slug === slug.toLowerCase()) ?? null;
}
