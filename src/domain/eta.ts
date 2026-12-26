import {
  DEFAULT_HANDOVER_MIN,
  DEFAULT_TRAVEL_SPEED_KMH,
} from "./constants";

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface EtaSettings {
  travelSpeedKmh?: number;
  handoverMin?: number;
}

const EARTH_RADIUS_KM = 6371;
export const MAX_CITY_RADIUS_KM = 35;

export function isWithinCityBounds(
  point: GeoPoint,
  cityCentre: GeoPoint,
  maxRadiusKm: number = MAX_CITY_RADIUS_KM,
): boolean {
  return haversineDistanceKm(point, cityCentre) <= maxRadiusKm;
}

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

export function haversineDistanceKm(a: GeoPoint, b: GeoPoint): number {
  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const lat1 = toRadians(a.lat);
  const lat2 = toRadians(b.lat);

  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return EARTH_RADIUS_KM * c;
}

export function computeTravelMinutes(
  distanceKm: number,
  speedKmh: number = DEFAULT_TRAVEL_SPEED_KMH,
): number {
  if (distanceKm <= 0) {
    return 0;
  }
  return Math.ceil((distanceKm / speedKmh) * 60);
}

export function computeEtaMinutes(
  prepMinutes: number,
  distanceKm: number,
  settings?: EtaSettings,
): { travelMinutes: number; handoverMinutes: number; etaMinutes: number } {
  const speedKmh = settings?.travelSpeedKmh ?? DEFAULT_TRAVEL_SPEED_KMH;
  const handoverMinutes = settings?.handoverMin ?? DEFAULT_HANDOVER_MIN;
  const travelMinutes = computeTravelMinutes(distanceKm, speedKmh);
  const etaMinutes = prepMinutes + travelMinutes + handoverMinutes;
  return { travelMinutes, handoverMinutes, etaMinutes };
}

export function computeCartEtaMinutes(
  prepMinutesList: readonly number[],
  distanceKm: number,
  settings?: EtaSettings,
): {
  prepMinutes: number;
  travelMinutes: number;
  handoverMinutes: number;
  etaMinutes: number;
} {
  const prepMinutes =
    prepMinutesList.length > 0 ? Math.max(...prepMinutesList) : 0;
  const { travelMinutes, handoverMinutes, etaMinutes } = computeEtaMinutes(
    prepMinutes,
    distanceKm,
    settings,
  );
  return { prepMinutes, travelMinutes, handoverMinutes, etaMinutes };
}

export function resolveCustomerLocation(
  profile: { lat: number | null; lng: number | null },
  cityCentre: GeoPoint,
): GeoPoint & { isCityCentre: boolean } {
  if (profile.lat !== null && profile.lng !== null) {
    return { lat: profile.lat, lng: profile.lng, isCityCentre: false };
  }
  return { lat: cityCentre.lat, lng: cityCentre.lng, isCityCentre: true };
}
