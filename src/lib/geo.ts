import type { City } from "@/domain/constants";
import { isWithinCityBounds } from "@/domain/eta";

export const CITY_CENTRES: Readonly<Record<City, { lat: number; lng: number }>> = {
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Mumbai: { lat: 19.076, lng: 72.8777 },
  Delhi: { lat: 28.6139, lng: 77.209 },
  Hyderabad: { lat: 17.385, lng: 78.4867 },
  Pune: { lat: 18.5204, lng: 73.8567 },
  Chennai: { lat: 13.0827, lng: 80.2707 },
};

export interface GeoSuggestion {
  label: string;
  sublabel: string;
  lat: number;
  lng: number;
}

interface PhotonFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: {
    name?: string;
    street?: string;
    housenumber?: string;
    district?: string;
    suburb?: string;
    city?: string;
    state?: string;
    country?: string;
  };
}

function formatPhotonFeature(f: PhotonFeature): GeoSuggestion | null {
  const coords = f.geometry?.coordinates;
  if (!coords || coords.length < 2) return null;
  const [lng, lat] = coords;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const p = f.properties ?? {};
  const streetLine = [p.housenumber, p.street].filter(Boolean).join(" ").trim();
  const primary = p.name || streetLine || p.suburb || p.district || p.city;
  if (!primary) return null;

  const secondaryParts = [p.suburb || p.district, p.city, p.state]
    .filter((x): x is string => Boolean(x) && x !== primary);
  const sublabel = secondaryParts.join(", ");

  const fullParts = [primary, p.suburb || p.district, p.city]
    .filter((x): x is string => Boolean(x))
    .filter((v, i, arr) => arr.indexOf(v) === i);

  return {
    label: fullParts.join(", "),
    sublabel,
    lat,
    lng,
  };
}

/**
 * Free, key-less address autocomplete via Photon (Komoot).
 * Always biased toward the selected city when available.
 */
export async function searchAddresses(
  query: string,
  city?: string | null,
  signal?: AbortSignal,
): Promise<GeoSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length < 3) return [];

  const params = new URLSearchParams({
    q: city ? `${trimmed}, ${city}` : trimmed,
    limit: "5",
    lang: "en",
  });
  const centre = city && city in CITY_CENTRES ? CITY_CENTRES[city as City] : null;
  if (centre) {
    params.set("lat", String(centre.lat));
    params.set("lon", String(centre.lng));
    // Restrict Photon search strictly around the selected city (~35 km box)
    const pad = 0.34;
    params.set(
      "bbox",
      `${(centre.lng - pad).toFixed(4)},${(centre.lat - pad).toFixed(4)},${(centre.lng + pad).toFixed(4)},${(centre.lat + pad).toFixed(4)}`,
    );
  }

  try {
    const res = await fetch(`https://photon.komoot.io/api/?${params.toString()}`, {
      signal,
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { features?: PhotonFeature[] };
    const results: GeoSuggestion[] = [];
    for (const f of data.features ?? []) {
      const formatted = formatPhotonFeature(f);
      if (!formatted) continue;
      if (
        centre &&
        !isWithinCityBounds({ lat: formatted.lat, lng: formatted.lng }, centre)
      ) {
        continue;
      }
      results.push(formatted);
    }
    return results;
  } catch {
    return [];
  }
}

/**
 * Free, key-less reverse geocoding via Photon (Komoot).
 */
export async function reverseGeocode(
  lat: number,
  lng: number,
  signal?: AbortSignal,
): Promise<string | null> {
  try {
    const res = await fetch(
      `https://photon.komoot.io/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&lang=en`,
      { signal },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { features?: PhotonFeature[] };
    const first = data.features?.[0];
    if (!first) return null;
    return formatPhotonFeature(first)?.label ?? null;
  } catch {
    return null;
  }
}
