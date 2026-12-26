"use client";

import "leaflet/dist/leaflet.css";
import React, { useEffect, useRef } from "react";
import L from "leaflet";

const OSM_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';

function createDotIcon(colorVar: string) {
  return L.divIcon({
    className: "twiggy-route-pin-wrap",
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    html: `<div style="display:flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:9999px;background:${colorVar};border:3px solid var(--surface);box-shadow:0 3px 10px rgba(28,25,23,0.28);"><span style="width:7px;height:7px;border-radius:9999px;background:var(--surface);"></span></div>`,
  });
}

export interface RouteMapProps {
  restaurantLat: number;
  restaurantLng: number;
  restaurantName: string;
  customerLat: number;
  customerLng: number;
  customerLabel?: string;
  className?: string;
}

export default function RouteMap({
  restaurantLat,
  restaurantLng,
  restaurantName,
  customerLat,
  customerLng,
  customerLabel = "Delivery location",
  className = "h-[200px]",
}: RouteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const rPoint: L.LatLngExpression = [restaurantLat, restaurantLng];
    const cPoint: L.LatLngExpression = [customerLat, customerLng];

    const map = L.map(containerRef.current, {
      scrollWheelZoom: false,
      zoomControl: false,
      attributionControl: true,
    });

    L.tileLayer(OSM_TILE_URL, {
      attribution: OSM_ATTRIBUTION,
      maxZoom: 19,
    }).addTo(map);

    const brandColor =
      getComputedStyle(document.documentElement)
        .getPropertyValue("--brand")
        .trim() || "currentColor";

    L.polyline([rPoint, cPoint], {
      color: brandColor,
      weight: 3,
      dashArray: "7 8",
      opacity: 0.85,
    }).addTo(map);

    L.marker(rPoint, {
      icon: createDotIcon("var(--brand)"),
    })
      .addTo(map)
      .bindTooltip(restaurantName, { direction: "top", offset: [0, -10] });

    L.marker(cPoint, {
      icon: createDotIcon("var(--success)"),
    })
      .addTo(map)
      .bindTooltip(customerLabel, { direction: "top", offset: [0, -10] });

    const bounds = L.latLngBounds([rPoint, cPoint]);
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });

    mapRef.current = map;

    const t = window.setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      window.clearTimeout(t);
      map.remove();
      mapRef.current = null;
    };
  }, [restaurantLat, restaurantLng, restaurantName, customerLat, customerLng, customerLabel]);

  return (
    <div
      ref={containerRef}
      className={`twiggy-map z-0 w-full overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface-warm)] ${className}`}
      style={{ boxShadow: "var(--shadow-card)" }}
      aria-label={`Delivery route map from ${restaurantName} to ${customerLabel}`}
    />
  );
}
