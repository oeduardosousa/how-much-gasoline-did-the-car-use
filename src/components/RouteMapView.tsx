"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { GeoJSONSource, Map as MapLibreMap, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { decodePolyline, type RouteResult } from "@/lib/maps/route";

/** OpenFreeMap: free public tiles, no key, no request limit, commercial use allowed. */
const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";
/** Required by the openrouteservice terms; OpenFreeMap/OpenStreetMap credits come from the style. */
const ROUTE_ATTRIBUTION = "Route © openrouteservice by HeiGIT";
const INK = "#141412";
const BOARD = "#F3F0E8";

function pin(n: number, label: string): HTMLElement {
  const el = document.createElement("span");
  el.textContent = String(n);
  el.setAttribute("role", "img");
  el.setAttribute("aria-label", label);
  el.style.cssText = `display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:${INK};color:${BOARD};border:2px solid ${BOARD};font:600 13px/1 Archivo,Arial,sans-serif;font-variant-numeric:tabular-nums`;
  return el;
}

/**
 * MapLibre map with the route line and numbered stops. The library loads only
 * when a route is shown. Calls onError when the map cannot start, so the
 * caller shows the distances alone.
 */
export function RouteMapView({ route, onError }: { route: RouteResult; onError: () => void }) {
  const t = useTranslations("route");
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const markers = useRef<Marker[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let created: MapLibreMap | null = null;
    (async () => {
      try {
        const { Map, setWorkerUrl, getVersion } = await import("maplibre-gl");
        if (cancelled || !box.current) return;
        // Served from public/ (scripts/copy-maplibre-worker.mjs); the version busts caches on upgrades.
        setWorkerUrl(`/vendor/maplibre-gl-worker.mjs?v=${getVersion()}`);
        created = new Map({
          container: box.current,
          style: STYLE_URL,
          center: [-47.9, -15.8],
          zoom: 3,
          cooperativeGestures: true,
          attributionControl: { compact: true, customAttribution: ROUTE_ATTRIBUTION },
          // MapLibre's own interface text, in the page's language (only the controls this map uses).
          locale: {
            "CooperativeGesturesHandler.WindowsHelpText": t("mapZoomWindows"),
            "CooperativeGesturesHandler.MacHelpText": t("mapZoomMac"),
            "CooperativeGesturesHandler.MobileHelpText": t("mapMoveMobile"),
            "AttributionControl.ToggleAttribution": t("mapCredits"),
            "Map.Title": t("mapLabel"),
          },
        });
        map.current = created;
        let loaded = false;
        created.on("load", () => {
          loaded = true;
          created!.addSource("route", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
          created!.addLayer({
            id: "route-line",
            type: "line",
            source: "route",
            layout: { "line-join": "round", "line-cap": "round" },
            paint: { "line-color": INK, "line-width": 4 },
          });
          // Start the credits folded behind the (i) button so they do not cover the route;
          // the same credits are always visible under the map and in the footer.
          const credits = box.current?.querySelector<HTMLDetailsElement>("details.maplibregl-ctrl-attrib");
          credits?.removeAttribute("open");
          credits?.classList.remove("maplibregl-compact-show");
          if (!cancelled) setReady(true);
        });
        // Before the style loads, an error means the map cannot start. Later tile errors are ignored.
        created.on("error", () => {
          if (!loaded && !cancelled) onError();
        });
      } catch {
        if (!cancelled) onError();
      }
    })();
    return () => {
      cancelled = true;
      markers.current.forEach((m) => m.remove());
      markers.current = [];
      created?.remove();
      map.current = null;
    };
  }, [onError, t]);

  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    let cancelled = false;
    (async () => {
      const { LngLatBounds, Marker } = await import("maplibre-gl");
      if (cancelled) return;
      const stops = [route.legs[0].start, ...route.legs.map((leg) => leg.end)];
      const path = decodePolyline(route.polyline);
      const line = (path.length > 1 ? path : stops).map((p) => [p.lng, p.lat]);
      (m.getSource("route") as GeoJSONSource | undefined)?.setData({
        type: "Feature",
        properties: {},
        geometry: { type: "LineString", coordinates: line },
      });
      markers.current.forEach((mk) => mk.remove());
      markers.current = stops.map((p, i) => new Marker({ element: pin(i + 1, t("stopMarker", { n: i + 1 })) }).setLngLat([p.lng, p.lat]).addTo(m));
      const bounds = new LngLatBounds();
      line.forEach((c) => bounds.extend(c as [number, number]));
      // Instant: the route line is the news, not a camera move.
      m.fitBounds(bounds, { padding: 40, maxZoom: 13, duration: 0 });
    })();
    return () => {
      cancelled = true;
    };
  }, [ready, route, t]);

  // MapLibre's CSS makes its container position: relative, so the sizing lives on a wrapper.
  return (
    <div className="absolute inset-0">
      <div ref={box} role="region" aria-label={t("mapLabel")} className="h-full w-full" />
    </div>
  );
}
