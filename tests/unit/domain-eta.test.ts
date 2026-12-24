import { describe, expect, it } from "vitest";
import {
  computeCartEtaMinutes,
  computeEtaMinutes,
  computeTravelMinutes,
  haversineDistanceKm,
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

  it("computes travel time at 20 km/h rounded up and adds 5 min handover", () => {
    expect(computeTravelMinutes(0)).toBe(0);
    // 5 km at 20 km/h = 15 min
    expect(computeTravelMinutes(5, 20)).toBe(15);
    // 5.1 km at 20 km/h = 15.3 -> ceil 16 min
    expect(computeTravelMinutes(5.1, 20)).toBe(16);

    expect(computeEtaMinutes(12, 5.1)).toEqual({
      travelMinutes: 16,
      handoverMinutes: 5,
      etaMinutes: 33,
    });
  });

  it("uses the longest prep time for a cart", () => {
    expect(computeCartEtaMinutes([10, 22, 15], 5)).toEqual({
      prepMinutes: 22,
      travelMinutes: 15,
      handoverMinutes: 5,
      etaMinutes: 42,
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
});
