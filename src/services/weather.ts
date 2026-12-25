import type { WeatherSnapshot } from "@/domain/suggestions";

const CITY_COORDS: Readonly<Record<string, { lat: number; lng: number }>> = {
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Mumbai: { lat: 19.076, lng: 72.8777 },
  Delhi: { lat: 28.6139, lng: 77.209 },
  Hyderabad: { lat: 17.385, lng: 78.4867 },
  Chennai: { lat: 13.0827, lng: 80.2707 },
  Pune: { lat: 18.5204, lng: 73.8567 },
};

const WEATHER_TTL_MS = 30 * 60 * 1000; // 30 minutes per TRD
const ERROR_TTL_MS = 5 * 60 * 1000;

interface CacheEntry {
  snapshot: WeatherSnapshot | null;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<WeatherSnapshot | null>>();

export function clearWeatherCacheForTest(): void {
  cache.clear();
  inflight.clear();
}

function fetchCityWeather(city: string): Promise<WeatherSnapshot | null> {
  const existing = inflight.get(city);
  if (existing) return existing;

  const coords = CITY_COORDS[city];
  if (!coords) return Promise.resolve(null);

  const p = (async () => {
    const now = Date.now();
    try {
      const url =
        `https://api.open-meteo.com/v1/forecast` +
        `?latitude=${coords.lat}&longitude=${coords.lng}` +
        `&current=temperature_2m,precipitation,weather_code` +
        `&timezone=Asia%2FKolkata`;

      const res = await fetch(url, {
        signal: AbortSignal.timeout(1200),
        cache: "no-store",
      });
      if (!res.ok) {
        cache.set(city, { snapshot: null, expiresAt: now + ERROR_TTL_MS });
        return null;
      }

      const data = (await res.json()) as {
        current?: {
          temperature_2m?: number;
          precipitation?: number;
          weather_code?: number;
        };
      };
      const cur = data.current;
      if (
        !cur ||
        typeof cur.temperature_2m !== "number" ||
        typeof cur.weather_code !== "number"
      ) {
        cache.set(city, { snapshot: null, expiresAt: now + ERROR_TTL_MS });
        return null;
      }

      const snapshot: WeatherSnapshot = {
        temperatureC: cur.temperature_2m,
        precipitationMm: typeof cur.precipitation === "number" ? cur.precipitation : 0,
        weatherCode: cur.weather_code,
      };
      cache.set(city, { snapshot, expiresAt: now + WEATHER_TTL_MS });
      return snapshot;
    } catch {
      cache.set(city, { snapshot: null, expiresAt: now + ERROR_TTL_MS });
      return null;
    } finally {
      inflight.delete(city);
    }
  })();

  inflight.set(city, p);
  return p;
}

export async function getCityWeather(
  city: string | null | undefined,
): Promise<WeatherSnapshot | null> {
  if (!city) return null;
  if (!CITY_COORDS[city]) return null;

  const now = Date.now();
  const cached = cache.get(city);
  if (cached && cached.expiresAt > now) {
    return cached.snapshot;
  }

  // Non-blocking stale-while-revalidate: never stall SSR or Genie on Open-Meteo.
  void fetchCityWeather(city);
  return cached?.snapshot ?? null;
}
