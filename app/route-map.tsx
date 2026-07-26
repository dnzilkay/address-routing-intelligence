"use client";

import type { Map as LeafletMap, LayerGroup } from "leaflet";
import { useEffect, useRef } from "react";
import type { RouteResult } from "./page";
import { SYNTHETIC_HUBS } from "@/lib/routing";

type Props = {
  result: RouteResult | null;
};

export function RouteMap({ result }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const resultLayerRef = useRef<LayerGroup | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    let active = true;

    void import("leaflet").then((L) => {
      if (!active || !containerRef.current || mapRef.current) return;

      const map = L.map(containerRef.current, {
        center: [38.9637, 35.2433],
        zoom: 5,
        minZoom: 5,
        maxZoom: 17,
        zoomControl: false,
        attributionControl: true,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap katkıda bulunanlar",
      }).addTo(map);

      L.control.zoom({ position: "bottomright" }).addTo(map);

      for (const hub of SYNTHETIC_HUBS) {
        L.circleMarker([hub.latitude, hub.longitude], {
          radius: 5,
          color: "#0c2d57",
          weight: 2,
          fillColor: "#62d6cc",
          fillOpacity: 0.82,
        })
          .bindTooltip(`${hub.regionCode} · ${hub.name}`, {
            direction: "top",
          })
          .addTo(map);
      }

      resultLayerRef.current = L.layerGroup().addTo(map);
      mapRef.current = map;

      window.setTimeout(() => map.invalidateSize(), 0);
    });

    return () => {
      active = false;
      resultLayerRef.current?.clearLayers();
      mapRef.current?.remove();
      resultLayerRef.current = null;
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!result || !mapRef.current || !resultLayerRef.current) return;

    let cancelled = false;

    void import("leaflet").then((L) => {
      if (
        cancelled ||
        !mapRef.current ||
        !resultLayerRef.current
      ) {
        return;
      }

      const layer = resultLayerRef.current;
      layer.clearLayers();

      const addressPoint: [number, number] = [
        result.address.latitude,
        result.address.longitude,
      ];
      const hubPoint: [number, number] = [
        result.nearestHub.latitude,
        result.nearestHub.longitude,
      ];

      L.polyline([addressPoint, hubPoint], {
        color: "#ff6a3d",
        weight: 3,
        opacity: 0.88,
        dashArray: "8 9",
      }).addTo(layer);

      const coverageCircle = L.circle(hubPoint, {
        radius: result.nearestHub.coverageRadiusKm * 1_000,
        color: "#0c7f82",
        weight: 2,
        opacity: 0.72,
        fillColor: "#62d6cc",
        fillOpacity: 0.09,
        dashArray: "7 8",
      })
        .bindTooltip("Sentetik kapsama profili", { direction: "top" })
        .addTo(layer);

      L.circleMarker(addressPoint, {
        radius: 9,
        color: "#ffffff",
        weight: 3,
        fillColor: "#ff6a3d",
        fillOpacity: 1,
      })
        .bindTooltip("Seçilen adres", { direction: "top" })
        .addTo(layer);

      L.circleMarker(hubPoint, {
        radius: 11,
        color: "#0c2d57",
        weight: 4,
        fillColor: "#62d6cc",
        fillOpacity: 1,
      })
        .bindTooltip("En yakın sentetik hub", { direction: "top" })
        .addTo(layer);

      const resultBounds = coverageCircle.getBounds();
      resultBounds.extend(addressPoint);

      mapRef.current.fitBounds(resultBounds, {
        padding: [56, 56],
        maxZoom: 10,
      });
    });

    return () => {
      cancelled = true;
    };
  }, [result]);

  return (
    <div
      ref={containerRef}
      className="route-map"
      role="img"
      aria-label={
        result
          ? "Seçilen adres ile en yakın sentetik hub arasındaki harita"
          : "Türkiye üzerindeki sentetik hub noktaları haritası"
      }
    />
  );
}
