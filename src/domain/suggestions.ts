export interface WeatherSnapshot {
  temperatureC: number;
  precipitationMm: number;
  weatherCode: number;
}

export type SuggestionTag =
  | "breakfast"
  | "lunch"
  | "evening_snack"
  | "dinner"
  | "late_night"
  | "rainy"
  | "hot"
  | "cool";

export interface SuggestionContext {
  tags: SuggestionTag[];
  dishNames: string[];
  headline: string;
  contextLine: string;
}

// Every dish name here matches an exact base name in data/dishes.json.
const TAG_DISHES: Readonly<Record<SuggestionTag, readonly string[]>> = {
  rainy: ["Pav Bhaji", "Medu Vada", "Dal Makhani"],
  hot: ["Fruit Custard", "Sprouts Chaat", "Bhel Puri"],
  cool: ["Butter Chicken", "Aloo Paratha", "Gulab Jamun"],
  breakfast: ["Idli Sambar", "Masala Dosa", "Aloo Paratha"],
  lunch: ["Veg Thali (Coastal)", "Jeera Rice", "Paneer Butter Masala"],
  evening_snack: ["Pani Puri", "Vada Pav", "Dabeli"],
  dinner: ["Dal Makhani", "Kadai Paneer", "Veg Dum Biryani"],
  late_night: ["Chocolate Brownie", "Schezwan Fried Rice", "Chicken Kathi Roll"],
};

// WMO weather codes indicating rain, drizzle, or thunderstorm
function isRainyWeatherCode(code: number): boolean {
  return (
    (code >= 51 && code <= 67) ||
    (code >= 80 && code <= 82) ||
    (code >= 95 && code <= 99)
  );
}

export function getIstHour(now: Date): number {
  const parts = new Intl.DateTimeFormat("en-IN", {
    hour: "numeric",
    hour12: false,
    timeZone: "Asia/Kolkata",
  }).formatToParts(now);
  const hourStr = parts.find((p) => p.type === "hour")?.value ?? "12";
  const h = Number.parseInt(hourStr, 10);
  return h === 24 ? 0 : h;
}

export function getTimeTag(now: Date): SuggestionTag {
  const hour = getIstHour(now);
  if (hour >= 5 && hour < 11) return "breakfast";
  if (hour >= 11 && hour < 16) return "lunch";
  if (hour >= 16 && hour < 19) return "evening_snack";
  if (hour >= 19 && hour < 23) return "dinner";
  return "late_night";
}

export function suggestionContext(
  now: Date,
  weather?: WeatherSnapshot | null,
): SuggestionContext {
  const timeTag = getTimeTag(now);
  const tags: SuggestionTag[] = [];

  if (weather) {
    if (weather.precipitationMm > 0 || isRainyWeatherCode(weather.weatherCode)) {
      tags.push("rainy");
    } else if (weather.temperatureC >= 32) {
      tags.push("hot");
    } else if (weather.temperatureC <= 18) {
      tags.push("cool");
    }
  }
  tags.push(timeTag);

  const dishes: string[] = [];
  for (const tag of tags) {
    for (const d of TAG_DISHES[tag]) {
      if (!dishes.includes(d)) dishes.push(d);
    }
    if (dishes.length >= 4) break;
  }
  const picked = dishes.slice(0, 3);

  const timeLabel: Readonly<Record<SuggestionTag, string>> = {
    breakfast: "breakfast",
    lunch: "lunch",
    evening_snack: "evening snacks",
    dinner: "dinner",
    late_night: "late-night cravings",
    rainy: "rainy weather",
    hot: "warm weather",
    cool: "cool weather",
  };

  let headline: string;
  if (tags.includes("rainy") && weather) {
    headline = `Rainy (${Math.round(weather.temperatureC)}°C) — great time for ${picked[0]} or ${picked[1]}.`;
  } else if (tags.includes("hot") && weather) {
    headline = `Warm outside (${Math.round(weather.temperatureC)}°C) — try something light like ${picked[0]} or ${picked[1]}.`;
  } else if (tags.includes("cool") && weather) {
    headline = `Cool evening (${Math.round(weather.temperatureC)}°C) — warm up with ${picked[0]} or ${picked[1]}.`;
  } else {
    headline = `Good for ${timeLabel[timeTag]} — try ${picked[0]} or ${picked[1]}.`;
  }

  const weatherPart = weather
    ? `${Math.round(weather.temperatureC)}°C${tags.includes("rainy") ? ", rainy" : ""}`
    : "weather unavailable";

  const contextLine = `Tags: ${tags.join(", ")}. Weather: ${weatherPart}. Real safe ideas to search: ${picked.join(", ")}.`;

  return { tags, dishNames: picked, headline, contextLine };
}
