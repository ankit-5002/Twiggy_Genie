export type FoodImageKey =
  | "biryani"
  | "dosa"
  | "north-indian"
  | "chinese"
  | "street-food"
  | "desserts"
  | "healthy"
  | "seafood";

const IMAGE_PATHS: Readonly<Record<FoodImageKey, string>> = {
  biryani: "/images/food/biryani.jpg",
  dosa: "/images/food/dosa.jpg",
  "north-indian": "/images/food/north-indian.jpg",
  chinese: "/images/food/chinese.jpg",
  "street-food": "/images/food/street-food.jpg",
  desserts: "/images/food/desserts.jpg",
  healthy: "/images/food/healthy.jpg",
  seafood: "/images/food/seafood.jpg",
};

export function getCuisineImage(cuisine: string): string {
  const lower = cuisine.toLowerCase();
  if (lower.includes("biryani")) return IMAGE_PATHS.biryani;
  if (lower.includes("south")) return IMAGE_PATHS.dosa;
  if (lower.includes("north")) return IMAGE_PATHS["north-indian"];
  if (lower.includes("chinese") || lower.includes("wok") || lower.includes("noodle")) {
    return IMAGE_PATHS.chinese;
  }
  if (lower.includes("street") || lower.includes("chaat")) return IMAGE_PATHS["street-food"];
  if (lower.includes("dessert") || lower.includes("sweet")) return IMAGE_PATHS.desserts;
  if (lower.includes("healthy") || lower.includes("salad")) return IMAGE_PATHS.healthy;
  if (lower.includes("seafood") || lower.includes("coastal")) return IMAGE_PATHS.seafood;
  return IMAGE_PATHS["north-indian"];
}

export const CRAVING_TILES: readonly {
  label: string;
  cuisine: string;
  image: string;
}[] = [
  { label: "Biryani", cuisine: "Biryani", image: IMAGE_PATHS.biryani },
  { label: "Dosa", cuisine: "South Indian", image: IMAGE_PATHS.dosa },
  { label: "North Indian", cuisine: "North Indian", image: IMAGE_PATHS["north-indian"] },
  { label: "Chinese", cuisine: "Chinese", image: IMAGE_PATHS.chinese },
  { label: "Street Food", cuisine: "Street Food", image: IMAGE_PATHS["street-food"] },
  { label: "Desserts", cuisine: "Desserts", image: IMAGE_PATHS.desserts },
];
