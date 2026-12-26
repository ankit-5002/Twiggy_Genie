"use client";

import "leaflet/dist/leaflet.css";
import React, { useEffect, useRef } from "react";
import L from "leaflet";
import { isWithinCityBounds, MAX_CITY_RADIUS_KM } from "@/domain/eta";

const OSM_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';

function createPinIcon() {
  return L.divIcon({
    className: "twiggy-map-pin-wrap",
    iconSize: [36, 40],
    iconAnchor: [18, 36],
    html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;width:36px;height:40px;"><span style="position:absolute;bottom:0;left:50%;width:14px;height:6px;transform:translateX(-50%);border-radius:9999px;background:rgba(28,25,23,0.28);filter:blur(1.5px);"></span><div style="position:relative;display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9999px 9999px 9999px 0;transform:rotate(-45deg) translateY(-4px);background:var(--brand);border:3px solid var(--surface);box-shadow:0 6px 16px rgba(212,64,12,0.38);"><span style="width:9px;height:9px;border-radius:9999px;background:var(--surface);"></span></div></div>`,
  });
}

function getCityBounds(centreLat: number, centreLng: number): L.LatLngBounds {
  const pad = 0.42;
  return L.latLngBounds(
    [centreLat - pad, centreLng - pad],
    [centreLat + pad, centreLng + pad],
  );
}

export default function LocationPicker({
  lat,
  lng,
  cityCentreLat,
  cityCentreLng,
  cityName,
  zoom = 14,
  onPick,
  onOutOfBounds,
}: {
  lat: number;
  lng: number;
  cityCentreLat: number;
  cityCentreLng: number;
  cityName: string;
  zoom?: number;
  onPick: (lat: number, lng: number) => void;
  onOutOfBounds?: () => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const lastValidRef = useRef<{ lat: number; lng: number }>({ lat, lng });
  const centreRef = useRef<{ lat: number; lng: number }>({
    lat: cityCentreLat,
    lng: cityCentreLng,
  });
  const onPickRef = useRef(onPick);
  const onOutOfBoundsRef = useRef(onOutOfBounds);

  useEffect(() => {
    onPickRef.current = onPick;
    onOutOfBoundsRef.current = onOutOfBounds;
    centreRef.current = { lat: cityCentreLat, lng: cityCentreLng };
  }, [onPick, onOutOfBounds, cityCentreLat, cityCentreLng]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [lat, lng],
      zoom,
      minZoom: 10,
      maxBounds: getCityBounds(cityCentreLat, cityCentreLng),
      maxBoundsViscosity: 0.85,
      scrollWheelZoom: false,
      zoomControl: false,
    });

    L.control.zoom({ position: "topright" }).addTo(map);

    L.tileLayer(OSM_TILE_URL, {
      attribution: OSM_ATTRIBUTION,
      maxZoom: 19,
    }).addTo(map);

    const brandColor =
      getComputedStyle(document.documentElement)
        .getPropertyValue("--brand")
        .trim() || "currentColor";

    const circle = L.circle([cityCentreLat, cityCentreLng], {
      radius: MAX_CITY_RADIUS_KM * 1000,
      color: brandColor,
      weight: 1.5,
      dashArray: "6 6",
      opacity: 0.45,
      fillColor: brandColor,
      fillOpacity: 0.03,
      interactive: false,
    }).addTo(map);

    const marker = L.marker([lat, lng], {
      draggable: true,
      icon: createPinIcon(),
    }).addTo(map);

    function trySelect(nextLat: number, nextLng: number) {
      if (!isWithinCityBounds({ lat: nextLat, lng: nextLng }, centreRef.current)) {
        // Snap pin back to last valid point inside the city
        marker.setLatLng([lastValidRef.current.lat, lastValidRef.current.lng]);
        onOutOfBoundsRef.current?.();
        return;
      }
      const rLat = Math.round(nextLat * 100_000) / 100_000;
      const rLng = Math.round(nextLng * 100_000) / 100_000;
      lastValidRef.current = { lat: rLat, lng: rLng };
      marker.setLatLng([rLat, rLng]);
      onPickRef.current(rLat, rLng);
    }

    marker.on("dragend", () => {
      const pos = marker.getLatLng();
      trySelect(pos.lat, pos.lng);
    });

    map.on("click", (e: L.LeafletMouseEvent) => {
      trySelect(e.latlng.lat, e.latlng.lng);
    });

    mapRef.current = map;
    markerRef.current = marker;
    circleRef.current = circle;

    const t = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      window.clearTimeout(t);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      circleRef.current = null;
    };
    // Initial mount only — updates handled in the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Recenter boundary & panning lock when the selected city changes
  useEffect(() => {
    const map = mapRef.current;
    const circle = circleRef.current;
    if (!map || !circle) return;

    circle.setLatLng([cityCentreLat, cityCentreLng]);
    map.setMaxBounds(getCityBounds(cityCentreLat, cityCentreLng));
  }, [cityCentreLat, cityCentreLng]);

  useEffect(() => {
    const map = mapRef.current;
    const marker = markerRef.current;
    if (!map || !marker) return;

    lastValidRef.current = { lat, lng };
    const current = marker.getLatLng();
    if (
      Math.abs(current.lat - lat) > 0.00001 ||
      Math.abs(current.lng - lng) > 0.00001
    ) {
      marker.setLatLng([lat, lng]);
      map.flyTo([lat, lng], Math.max(map.getZoom(), zoom), { duration: 0.5 });
    }
  }, [lat, lng, zoom]);

  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface-warm)]"
      style={{ boxShadow: "var(--shadow-card)" }}
    >
      <div
        ref={containerRef}
        className="twiggy-map z-0 h-[256px] w-full"
        aria-label={`Interactive delivery location map restricted to ${cityName}`}
      />
      <span
        className="pointer-events-none absolute left-3 top-3 z-[400] inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--surface)]/92 px-3 py-1 text-[11px] font-semibold text-[var(--ink)] backdrop-blur-sm"
        style={{ boxShadow: "var(--shadow-card)" }}
      >
        Inside {cityName} · drag pin or tap map
      </span>
    </div>
  );
}
