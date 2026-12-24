import {
  ALLERGENS,
  ALLERGEN_SET,
  CITIES,
  DIETS,
  type Allergen,
  type City,
  type Diet,
  type VegType,
} from "./constants";

/* -------------------------------------------------------------------------- */
/* Alias tables (case-insensitive, trimmed, collapsed whitespace)             */
/* -------------------------------------------------------------------------- */

const ALLERGEN_ALIASES: Readonly<Record<string, Allergen>> = {
  // dairy
  dairy: "dairy",
  milk: "dairy",
  lactose: "dairy",
  doodh: "dairy",
  dudh: "dairy",
  दूध: "dairy",
  butter: "dairy",
  makhan: "dairy",
  ghee: "dairy",
  cream: "dairy",
  cheese: "dairy",
  curd: "dairy",
  dahi: "dairy",
  दही: "dairy",
  malai: "dairy",
  whey: "dairy",

  // gluten
  gluten: "gluten",
  wheat: "gluten",
  maida: "gluten",
  मैदा: "gluten",
  gehun: "gluten",
  gehu: "gluten",
  गेहूं: "gluten",
  atta: "gluten",
  aata: "gluten",
  barley: "gluten",
  rye: "gluten",

  // soy
  soy: "soy",
  soya: "soy",
  soybean: "soy",
  soybeans: "soy",
  soyabean: "soy",
  soyabeans: "soy",
  tofu: "soy",
  सोया: "soy",

  // peanut
  peanut: "peanut",
  peanuts: "peanut",
  groundnut: "peanut",
  groundnuts: "peanut",
  moongfali: "peanut",
  mungfali: "peanut",
  moongphali: "peanut",
  mungphali: "peanut",
  मूंगफली: "peanut",
  singdana: "peanut",
  shengdana: "peanut",

  // tree_nut
  tree_nut: "tree_nut",
  "tree nut": "tree_nut",
  "tree nuts": "tree_nut",
  treenut: "tree_nut",
  treenuts: "tree_nut",
  nuts: "tree_nut",
  nut: "tree_nut",
  kaju: "tree_nut",
  काजू: "tree_nut",
  cashew: "tree_nut",
  cashews: "tree_nut",
  badam: "tree_nut",
  बादाम: "tree_nut",
  almond: "tree_nut",
  almonds: "tree_nut",
  walnut: "tree_nut",
  walnuts: "tree_nut",
  akhrot: "tree_nut",
  pista: "tree_nut",
  pistachio: "tree_nut",
  pistachios: "tree_nut",
  hazelnut: "tree_nut",
  hazelnuts: "tree_nut",
  mewa: "tree_nut",

  // egg
  egg: "egg",
  eggs: "egg",
  anda: "egg",
  ande: "egg",
  andaa: "egg",
  अंडा: "egg",
  अंडे: "egg",

  // shellfish
  shellfish: "shellfish",
  "shell fish": "shellfish",
  prawn: "shellfish",
  prawns: "shellfish",
  shrimp: "shellfish",
  shrimps: "shellfish",
  jhinga: "shellfish",
  jheenga: "shellfish",
  झींगा: "shellfish",
  crab: "shellfish",
  crabs: "shellfish",
  lobster: "shellfish",
  lobsters: "shellfish",
  kekda: "shellfish",
};

const DIET_ALIASES: Readonly<Record<string, Diet>> = {
  veg: "veg",
  vegetarian: "veg",
  veggie: "veg",
  "pure veg": "veg",
  shakahari: "veg",

  jain: "jain",
  "jain veg": "jain",
  "jain friendly": "jain",

  eggetarian: "eggetarian",
  eggeterian: "eggetarian",
  egg: "eggetarian",
  "veg + egg": "eggetarian",
  "veg and egg": "eggetarian",
  "ovo vegetarian": "eggetarian",
  ovo: "eggetarian",

  nonveg: "nonveg",
  "non-veg": "nonveg",
  "non veg": "nonveg",
  nonvegetarian: "nonveg",
  "non-vegetarian": "nonveg",
  "non vegetarian": "nonveg",
  meat: "nonveg",
  maansahari: "nonveg",
};

const CITY_ALIASES: Readonly<Record<string, City>> = {
  bengaluru: "Bengaluru",
  bangalore: "Bengaluru",
  bengalore: "Bengaluru",
  blr: "Bengaluru",

  mumbai: "Mumbai",
  bombay: "Mumbai",
  bom: "Mumbai",

  delhi: "Delhi",
  "new delhi": "Delhi",
  dilli: "Delhi",
  del: "Delhi",

  hyderabad: "Hyderabad",
  hyd: "Hyderabad",
  secunderabad: "Hyderabad",

  chennai: "Chennai",
  madras: "Chennai",
  maa: "Chennai",

  pune: "Pune",
  poona: "Pune",
  pnq: "Pune",
};

export const DISH_QUERY_ALIASES: Readonly<Record<string, string>> = {
  murgh: "chicken",
  murg: "chicken",
  jhinga: "prawn",
  anda: "egg",
  ande: "egg",
  machli: "fish",
  macchi: "fish",
  kekda: "crab",
  gosht: "mutton",
  aloo: "aloo",
  chole: "chole",
};

function cleanKey(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ");
}

export function isAllergen(value: string): value is Allergen {
  return ALLERGEN_SET.has(value as Allergen);
}

export function isDiet(value: string): value is Diet {
  return (DIETS as readonly string[]).includes(value);
}

export function isCity(value: string): value is City {
  return (CITIES as readonly string[]).includes(value);
}

export type NormalizedAllergenResult =
  | { kind: "allergen"; value: Allergen }
  | { kind: "custom_term"; value: string }
  | { kind: "empty" };

export function normalizeAllergen(term: string): NormalizedAllergenResult {
  const key = cleanKey(term);
  if (!key) {
    return { kind: "empty" };
  }
  const canonical = ALLERGEN_ALIASES[key] ?? ALLERGEN_ALIASES[key.replace(/-/g, " ")];
  if (canonical) {
    return { kind: "allergen", value: canonical };
  }
  return { kind: "custom_term", value: key };
}

export function normalizeAllergenList(terms: readonly string[]): {
  allergens: Allergen[];
  avoidTerms: string[];
} {
  const allergenSet = new Set<Allergen>();
  const termSet = new Set<string>();

  for (const raw of terms) {
    const res = normalizeAllergen(raw);
    if (res.kind === "allergen") {
      allergenSet.add(res.value);
    } else if (res.kind === "custom_term") {
      termSet.add(res.value);
    }
  }

  return {
    allergens: [...allergenSet].sort((a, b) => ALLERGENS.indexOf(a) - ALLERGENS.indexOf(b)),
    avoidTerms: [...termSet].sort(),
  };
}

export function normalizeDiet(raw: string): Diet | null {
  const key = cleanKey(raw);
  if (!key) return null;
  return DIET_ALIASES[key] ?? null;
}

export function normalizeCity(raw: string): City | null {
  const key = cleanKey(raw);
  if (!key) return null;
  return CITY_ALIASES[key] ?? null;
}

export function normalizeSearchQuery(raw: string): string {
  const key = cleanKey(raw);
  if (!key) return "";
  return key
    .split(" ")
    .map((word) => DISH_QUERY_ALIASES[word] ?? word)
    .join(" ");
}

/* -------------------------------------------------------------------------- */
/* Dish eligibility rules (R1, R2, R3)                                        */
/* -------------------------------------------------------------------------- */

export interface DishForCheck {
  name: string;
  vegType: VegType;
  jainFriendly: boolean;
  allergens: readonly string[];
}

export interface EligibilityContext {
  diet: Diet;
  allergens: readonly string[];
  avoidTerms?: readonly string[];
}

export interface Violation {
  kind: "allergen" | "diet" | "custom_term";
  value: string;
}

export interface CheckDishResult {
  ok: boolean;
  violations: Violation[];
}

export function dietAllowsDish(
  diet: Diet,
  dish: Pick<DishForCheck, "vegType" | "jainFriendly">,
): boolean {
  switch (diet) {
    case "veg":
      return dish.vegType === "veg";
    case "jain":
      return dish.vegType === "veg" && dish.jainFriendly;
    case "eggetarian":
      return dish.vegType === "veg" || dish.vegType === "egg";
    case "nonveg":
      return true;
  }
}

export function mergeAvoidAllergens(
  ...lists: readonly (readonly string[] | undefined)[]
): { allergens: Allergen[]; avoidTerms: string[] } {
  const combined: string[] = [];
  for (const list of lists) {
    if (list) {
      combined.push(...list);
    }
  }
  return normalizeAllergenList(combined);
}

export function checkDish(
  dish: DishForCheck,
  ctx: EligibilityContext,
): CheckDishResult {
  const violations: Violation[] = [];

  // R2: Diet check
  if (!dietAllowsDish(ctx.diet, dish)) {
    const value =
      ctx.diet === "jain" && dish.vegType === "veg" && !dish.jainFriendly
        ? "not_jain_friendly"
        : dish.vegType;
    violations.push({ kind: "diet", value });
  }

  // Normalise profile/request allergens and custom avoid-terms together so
  // callers cannot accidentally drop an alias or unknown term.
  const norm = normalizeAllergenList([
    ...ctx.allergens,
    ...(ctx.avoidTerms ?? []),
  ]);

  const dishAllergens = new Set(dish.allergens.map((a) => cleanKey(a)));

  // R1 & R3: Canonical allergen check
  for (const allergen of norm.allergens) {
    if (dishAllergens.has(allergen)) {
      violations.push({ kind: "allergen", value: allergen });
    }
  }

  // Custom avoid-terms match case-insensitively against dish name and allergens
  const dishNameLower = dish.name.toLowerCase();
  const dishAllergensLower = dish.allergens.map((a) => a.toLowerCase());
  for (const term of norm.avoidTerms) {
    const inName = dishNameLower.includes(term);
    const inAllergens = dishAllergensLower.some((a) => a.includes(term));
    if (inName || inAllergens) {
      violations.push({ kind: "custom_term", value: term });
    }
  }

  return {
    ok: violations.length === 0,
    violations,
  };
}
