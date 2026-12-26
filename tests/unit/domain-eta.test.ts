import { describe, expect, it } from "vitest";
import {
  computeCartEtaMinutes,
  computeEtaMinutes,
  computeTravelMinutes,
  haversineDistanceKm,
  isWithinCityBounds,
  resolveCustomerLocation,
} from "@/domain/eta";

describe("eta helpers", () => {
  it("computes haversine distance accurately for known coordinates", () => {
    // 1 degree latitude ~= 111.19 km
    const d = haversineDistanceKm({ lat: 12.0, lng: 77.0 }, { lat: 13.0, lng: 77.0 });
    expect(d).toBeGreaterThan(110.5);
    expect(d).toBeLessThan(111.9);

    expect(
      haversineDistanceKm({ lat: 12.97, lng: 77.59 }, { lat: 12.97, lng: 77.59 }),
    ).toBe(0);
  });

  it("computes travel time at default 35 km/h (and explicit speeds) rounded up plus 5 min handover", () => {
    expect(computeTravelMinutes(0)).toBe(0);
    // 5 km at 20 km/h = 15 min
    expect(computeTravelMinutes(5, 20)).toBe(15);
    // 5.1 km at 20 km/h = 15.3 -> ceil 16 min
    expect(computeTravelMinutes(5.1, 20)).toBe(16);
    // Default 35 km/h (midpoint of 30–40 km/h): 7 km -> 12 min
    expect(computeTravelMinutes(7)).toBe(12);
    // 5.1 km at 35 km/h = 8.74 -> ceil 9 min; + 12 prep + 5 handover = 26 min
    expect(computeEtaMinutes(12, 5.1)).toEqual({
      travelMinutes: 9,
      handoverMinutes: 5,
      etaMinutes: 26,
    });
  });

  it("uses the longest prep time for a cart", () => {
    // 5 km at default 35 km/h = 8.57 -> ceil 9 min; + 22 prep + 5 handover = 36 min
    expect(computeCartEtaMinutes([10, 22, 15], 5)).toEqual({
      prepMinutes: 22,
      travelMinutes: 9,
      handoverMinutes: 5,
      etaMinutes: 36,
    });
  });

  it("falls back to city centre when profile lat/lng are null", () => {
    const centre = { lat: 12.9716, lng: 77.5946 };
    expect(resolveCustomerLocation({ lat: null, lng: null }, centre)).toEqual({
      ...centre,
      isCityCentre: true,
    });
    expect(
      resolveCustomerLocation({ lat: 13.0, lng: 77.6 }, centre),
    ).toEqual({
      lat: 13.0,
      lng: 77.6,
      isCityCentre: false,
    });
  });

  it("enforces delivery pins stay within the selected city radius", () => {
    const bengaluru = { lat: 12.9716, lng: 77.5946 };
    // Whitefield (~16 km from centre) — allowed
    expect(isWithinCityBounds({ lat: 12.9698, lng: 77.75 }, bengaluru)).toBe(true);
    // Mysuru / Mumbai — rejected
    expect(isWithinCityBounds({ lat: 12.2958, lng: 76.6394 }, bengaluru)).toBe(false);
    expect(isWithinCityBounds({ lat: 19.076, lng: 72.8777 }, bengaluru)).toBe(false);
  });
});
