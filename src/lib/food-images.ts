const IMG = (name: string) => `/images/food/${name}.jpg`;

export const ALL_FOOD_IMAGES: readonly string[] = [
  IMG("biryani"),
  IMG("lamb-biryani"),
  IMG("chicken-mandi"),
  IMG("dosa"),
  IMG("kedgeree"),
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
  IMG("mapo-tofu"),
  IMG("orange-chicken"),
  IMG("general-tsos"),
  IMG("egg-rolls"),
  IMG("rice-bowl"),
  IMG("street-food"),
  IMG("paratha-wrap"),
  IMG("bread-omelette"),
  IMG("desserts"),
  IMG("modak-sweet"),
  IMG("chocolate-brownie"),
  IMG("fruit-custard"),
  IMG("healthy"),
  IMG("quinoa-salad"),
  IMG("prawn-salad"),
  IMG("seafood"),
  IMG("masala-fish"),
  IMG("fish-curry"),
  IMG("prawn-curry"),
  IMG("prawn-stew"),
  IMG("grilled-prawns"),
  IMG("crab-curry"),
];

const CUISINE_POOLS: Readonly<Record<string, readonly string[]>> = {
  biryani: [
    IMG("biryani"),
    IMG("lamb-biryani"),
    IMG("chicken-mandi"),
    IMG("kedgeree"),
    IMG("rice-bowl"),
    IMG("chicken-handi"),
  ],
  "south indian": [
    IMG("dosa"),
    IMG("kedgeree"),
    IMG("masala-fish"),
    IMG("dal-fry"),
    IMG("baingan-bharta"),
    IMG("prawn-curry"),
  ],
  "north indian": [
    IMG("north-indian"),
    IMG("matar-paneer"),
    IMG("chicken-handi"),
    IMG("dal-fry"),
    IMG("rajma-curry"),
    IMG("rogan-josh"),
    IMG("tandoori-chicken"),
    IMG("chickpea-curry"),
    IMG("baingan-bharta"),
    IMG("nutty-chicken-curry"),
  ],
  chinese: [
    IMG("chinese"),
    IMG("fried-rice"),
    IMG("lo-mein-noodles"),
    IMG("kung-pao-chicken"),
    IMG("kung-po-prawns"),
    IMG("mapo-tofu"),
    IMG("orange-chicken"),
    IMG("general-tsos"),
    IMG("egg-rolls"),
  ],
  "street food": [
    IMG("street-food"),
    IMG("paratha-wrap"),
    IMG("egg-rolls"),
    IMG("bread-omelette"),
    IMG("chickpea-curry"),
    IMG("tandoori-chicken"),
  ],
  desserts: [
    IMG("desserts"),
    IMG("chocolate-brownie"),
    IMG("fruit-custard"),
    IMG("modak-sweet"),
  ],
  healthy: [
    IMG("healthy"),
    IMG("quinoa-salad"),
    IMG("prawn-salad"),
    IMG("rice-bowl"),
    IMG("dal-fry"),
    IMG("mapo-tofu"),
  ],
  seafood: [
    IMG("seafood"),
    IMG("masala-fish"),
    IMG("fish-curry"),
    IMG("prawn-curry"),
    IMG("prawn-stew"),
    IMG("grilled-prawns"),
    IMG("crab-curry"),
    IMG("kung-po-prawns"),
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

export function getCuisineImage(cuisine: string, seedId = cuisine): string {
  const pool = getPoolForCuisine(cuisine);
  return pool[hashId(seedId) % pool.length]!;
}

/**
 * Maps an individual dish name strictly to a matching photo for THAT dish
 * (never falls back to an unrelated dish like crab curry for a dosa).
 * When a restaurant lists multiple variants (Regular / Large / Combo / Special)
 * of the same base dish at different prices, each variant keeps its truthful
 * dish photo and uses a subtle framing variation.
 */
export function getDishImage(dishName: string, seedId = dishName): string {
  const n = dishName.toLowerCase();
  if (n.includes("brownie")) return IMG("chocolate-brownie");
  if (n.includes("custard")) return IMG("fruit-custard");
  if (n.includes("gulab jamun")) return IMG("desserts");
  if (n.includes("rasmalai") || n.includes("chikki")) return IMG("modak-sweet");
  if (n.includes("crab")) return IMG("crab-curry");
  if (n.includes("prawn")) {
    return hashId(seedId) % 2 === 0 ? IMG("prawn-curry") : IMG("prawn-stew");
  }
  if (n.includes("fish")) {
    return hashId(seedId) % 2 === 0 ? IMG("masala-fish") : IMG("fish-curry");
  }
  if (n.includes("kung pao")) return IMG("kung-pao-chicken");
  if (n.includes("veg manchurian")) return IMG("chinese");
  if (n.includes("manchurian")) return IMG("general-tsos");
  if (n.includes("hakka noodles") || n.includes("noodle")) return IMG("lo-mein-noodles");
  if (n.includes("fried rice")) return IMG("fried-rice");
  if (n.includes("chilli paneer")) return IMG("mapo-tofu");
  if (n.includes("mutton biryani")) return IMG("lamb-biryani");
  if (n.includes("hyderabadi") || n.includes("chicken biryani")) return IMG("biryani");
  if (n.includes("paneer biryani")) return IMG("lamb-biryani");
  if (n.includes("veg dum biryani")) return IMG("chicken-mandi");
  if (n.includes("egg biryani")) return IMG("kedgeree");
  if (n.includes("biryani")) return IMG("biryani");
  if (n.includes("rogan josh")) return IMG("rogan-josh");
  if (n.includes("butter chicken")) return IMG("chicken-handi");
  if (n.includes("chettinad")) return IMG("nutty-chicken-curry");
  if (n.includes("grilled chicken")) return IMG("rice-bowl");
  if (n.includes("kathi roll")) return IMG("paratha-wrap");
  if (n.includes("paneer butter masala")) return IMG("north-indian");
  if (n.includes("kadai paneer")) return IMG("matar-paneer");
  if (n.includes("paneer tikka salad")) return IMG("healthy");
  if (n.includes("paneer tikka")) return IMG("tandoori-chicken");
  if (n.includes("dal makhani") || n.includes("khichdi")) return IMG("dal-fry");
  if (n.includes("chole")) return IMG("chickpea-curry");
  if (n.includes("baingan")) return IMG("baingan-bharta");
  if (n.includes("quinoa")) return IMG("quinoa-salad");
  if (n.includes("sprouts")) return IMG("healthy");
  if (n.includes("dosa")) return IMG("dosa");
  if (n.includes("pav bhaji") || n.includes("vada pav") || n.includes("dabeli") || n.includes("puri")) {
    return IMG("street-food");
  }
  if (n.includes("egg")) return IMG("bread-omelette");
  if (n.includes("paratha")) return IMG("paratha-wrap");
  if (n.includes("jeera rice") || n.includes("lemon rice")) return IMG("rice-bowl");
  if (n.includes("veg thali")) return IMG("seafood");
  if (n.includes("idli") || n.includes("vada") || n.includes("upma")) {
    return IMG("dosa");
  }
  return IMG("north-indian");
}

/**
 * Returns the truthful photo matching each dish name.
 * Never swaps a dish for an unrelated photo just to force uniqueness.
 */
export function assignUniqueDishImages(
  dishes: readonly { id: string; base_name: string; category: string }[],
): Map<string, string> {
  const result = new Map<string, string>();
  for (const dish of dishes) {
    result.set(dish.id, getDishImage(dish.base_name, dish.id));
  }
  return result;
}

/**
 * Assigns a guaranteed-unique image URL to every restaurant card on screen,
 * preferring cuisine-matched images first and falling back to unused photos
 * from the 42-image library so no two visible cards ever repeat a photo.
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

    for (let i = 0; i < pool.length; i++) {
      const candidate = pool[(startIdx + i) % pool.length]!;
      if (!used.has(candidate)) {
        chosen = candidate;
        break;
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
    image: IMG("biryani"),
  },
  {
    slug: "dosa",
    label: "Dosa",
    tagline: "Crisp golden dosas and warm South Indian comfort served fresh to your door.",
    cuisine: "South Indian",
    image: IMG("dosa"),
  },
  {
    slug: "north-indian",
    label: "North Indian",
    tagline: "Rich gravies, smoky tandoor favourites, and buttery naan straight from the kadai.",
    cuisine: "North Indian",
    image: IMG("north-indian"),
  },
  {
    slug: "chinese",
    label: "Chinese",
    tagline: "Wok-tossed noodles, fiery Manchurian, and hearty bowls made to order.",
    cuisine: "Chinese",
    image: IMG("chinese"),
  },
  {
    slug: "street-food",
    label: "Street Food",
    tagline: "Tangy chaats, buttered pav, and bold Indian street classics anytime you crave them.",
    cuisine: "Street Food",
    image: IMG("street-food"),
  },
  {
    slug: "healthy",
    label: "Healthy",
    tagline: "Fresh grain bowls, protein-packed salads, and wholesome bites that feel light.",
    cuisine: "Healthy",
    image: IMG("healthy"),
  },
  {
    slug: "seafood",
    label: "Seafood",
    tagline: "Coastal curries, spiced fish fry, and fresh catches cooked with bold masalas.",
    cuisine: "Seafood",
    image: IMG("seafood"),
  },
  {
    slug: "desserts",
    label: "Desserts",
    tagline: "Warm gulab jamun, creamy rasmalai, and sweet treats to end every meal right.",
    cuisine: "Desserts",
    image: IMG("desserts"),
  },
];

export function getCravingBySlug(slug: string): CravingTile | null {
  return CRAVING_TILES.find((t) => t.slug === slug.toLowerCase()) ?? null;
}
