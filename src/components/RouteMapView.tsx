"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { GeoJSONSource, Map as MapLibreMap, Marker, LngLatBounds } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { decodePolyline, type LatLng } from "@/lib/maps/route";
import { pointAlong } from "@/lib/trip/ticks";
import type { FoundRoute } from "./RouteStep";

/** OpenFreeMap: free public tiles, no key, no request limit, commercial use allowed. */
const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";
/** Required by the openrouteservice terms; OpenFreeMap/OpenStreetMap credits come from the style. */
const ROUTE_ATTRIBUTION = "Route © openrouteservice by HeiGIT";
/** DESIGN.md: land, water, road and casing. */
/** MapLibre paints need literal colours: these mirror the land, water, road and white tokens. */
const LAND = "#e6eadf";
const WATER = "#c9d7d8";
const ROAD = "#c42a1e";
const CASING = "#ffffff";

export type MapTicks = { key: string; marks: { label: string; at: number; minor: boolean }[] };

function el(className: string, text?: string): HTMLElement {
  const node = document.createElement("span");
  node.className = className;
  if (text) node.textContent = text;
  node.setAttribute("aria-hidden", "true");
  return node;
}

/** The first part of a place name: "Paraty, RJ, Brasil" → "Paraty". */
export function shortPlace(label: string): string {
  return label.split(",")[0].trim() || label.trim();
}

/** Instant: the route line is the news, not a camera move. */
const FRAME = { padding: { top: 44, bottom: 52, left: 56, right: 56 }, maxZoom: 13, duration: 0 } as const;

/**
 * MapLibre map with the route, its stops, leg distances and, after a result,
 * the litre ticks. The library loads only when a route is shown. Calls onError
 * when the map cannot start, so the caller falls back to the straight road.
 */
export function RouteMapView({
  route,
  legLabels,
  ticks,
  onError,
}: {
  route: FoundRoute;
  legLabels: string[];
  ticks: MapTicks | null;
  onError: () => void;
}) {
  const t = useTranslations("route");
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibreMap | null>(null);
  const placeMarkers = useRef<Marker[]>([]);
  const tickMarkers = useRef<Marker[]>([]);
  const [ready, setReady] = useState(false);
  const [path, setPath] = useState<LatLng[]>([]);
  /** The route's bounds, kept so a resized map can frame it again. */
  const framed = useRef<LngLatBounds | null>(null);
  /** Once the user pans or zooms, a resize keeps their view. */
  const userMoved = useRef(false);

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
          // North stays up so the ticks keep their angle, like a printed map.
          dragRotate: false,
          pitchWithRotate: false,
          touchPitch: false,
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
        created.touchZoomRotate.disableRotation();
        created.keyboard.disableRotation();
        map.current = created;
        created.on("movestart", (e) => {
          if (e.originalEvent) userMoved.current = true;
        });
        created.on("resize", () => {
          if (framed.current && !userMoved.current) created?.fitBounds(framed.current, FRAME);
        });
        let loaded = false;
        created.on("load", () => {
          loaded = true;
          const m = created!;
          for (const layer of m.getStyle().layers) {
            if (layer.type === "background") m.setPaintProperty(layer.id, "background-color", LAND);
            else if (layer.type === "fill" && layer.id.startsWith("water")) m.setPaintProperty(layer.id, "fill-color", WATER);
            // The base map's own names stay as a quiet layer under the trip's places.
            else if (layer.type === "symbol") m.setPaintProperty(layer.id, "text-opacity", 0.5);
          }
          m.addSource("route", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
          const layout = { "line-join": "round", "line-cap": "round" } as const;
          m.addLayer({ id: "route-casing", type: "line", source: "route", layout, paint: { "line-color": CASING, "line-width": 10 } });
          m.addLayer({ id: "route-line", type: "line", source: "route", layout, paint: { "line-color": ROAD, "line-width": 5 } });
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
      placeMarkers.current.forEach((m) => m.remove());
      tickMarkers.current.forEach((m) => m.remove());
      placeMarkers.current = [];
      tickMarkers.current = [];
      created?.remove();
      map.current = null;
    };
  }, [onError, t]);

  // The route, its stops and the leg distances.
  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    let cancelled = false;
    (async () => {
      const { LngLatBounds, Marker } = await import("maplibre-gl");
      if (cancelled) return;
      const stops = [route.legs[0].start, ...route.legs.map((leg) => leg.end)];
      const decoded = decodePolyline(route.polyline);
      const line = decoded.length > 1 ? decoded : stops;
      (m.getSource("route") as GeoJSONSource | undefined)?.setData({
        type: "Feature",
        properties: {},
        geometry: { type: "LineString", coordinates: line.map((p) => [p.lng, p.lat]) },
      });
      placeMarkers.current.forEach((mk) => mk.remove());
      const last = stops.length - 1;
      const marks: Marker[] = stops.flatMap((p, i) => {
        const kind = i === 0 ? "mk mk-start" : i === last ? "mk mk-end" : "mk mk-stop";
        const name = shortPlace(route.labels[i] ?? "");
        const out = [new Marker({ element: el(kind) }).setLngLat([p.lng, p.lat])];
        if (name) out.push(new Marker({ element: el("mk-label", name), anchor: "top", offset: [0, 13] }).setLngLat([p.lng, p.lat]));
        return out;
      });
      // Each leg's distance at the middle of that leg, measured along the road.
      let before = 0;
      route.legs.forEach((leg, i) => {
        const mid = pointAlong(line, route.totalKm > 0 ? (before + leg.distanceKm / 2) / route.totalKm : 0.5);
        before += leg.distanceKm;
        if (mid && legLabels[i]) marks.push(new Marker({ element: el("mk-leg", legLabels[i]), anchor: "bottom", offset: [0, -10] }).setLngLat([mid.at.lng, mid.at.lat]));
      });
      marks.forEach((mk) => mk.addTo(m));
      placeMarkers.current = marks;
      const bounds = new LngLatBounds();
      line.forEach((p) => bounds.extend([p.lng, p.lat]));
      framed.current = bounds;
      userMoved.current = false;
      m.fitBounds(bounds, FRAME);
      setPath(line);
    })();
    return () => {
      cancelled = true;
    };
  }, [ready, route, legLabels]);

  // Litre ticks across the road, square to it where they fall.
  useEffect(() => {
    const m = map.current;
    tickMarkers.current.forEach((mk) => mk.remove());
    tickMarkers.current = [];
    if (!ready || !m || !ticks || path.length < 2) return;
    let cancelled = false;
    // Hide a tick's figure when it would cover a place name, a stop or a leg distance.
    const declutter = () => {
      const root = box.current;
      if (!root) return;
      const taken = [...root.querySelectorAll<HTMLElement>(".mk, .mk-label, .mk-leg")].map((e) => e.getBoundingClientRect());
      root.querySelectorAll<HTMLElement>(".mk-tick span").forEach((span) => {
        const r = span.getBoundingClientRect();
        const hit = r.width > 0 && taken.some((o) => r.left < o.right + 2 && r.right > o.left - 2 && r.top < o.bottom + 2 && r.bottom > o.top - 2);
        span.classList.toggle("is-crowded", hit);
      });
    };
    m.on("moveend", declutter);
    m.on("resize", declutter);
    (async () => {
      const { Marker } = await import("maplibre-gl");
      if (cancelled) return;
      tickMarkers.current = ticks.marks.flatMap((mark, i) => {
        const p = pointAlong(path, mark.at);
        if (!p) return [];
        // Web Mercator keeps angles, and the map never rotates, so the angle holds at every zoom.
        const a = m.project([p.from.lng, p.from.lat]);
        const b = m.project([p.to.lng, p.to.lat]);
        const angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
        const node = el(`mk-tick tick-in${mark.minor ? " is-minor" : ""}`);
        node.style.setProperty("--i", String(i));
        node.style.setProperty("--angle", `${angle}deg`);
        node.append(document.createElement("i"), Object.assign(document.createElement("span"), { textContent: mark.label }));
        return [new Marker({ element: node }).setLngLat([p.at.lng, p.at.lat]).addTo(m)];
      });
      requestAnimationFrame(declutter);
    })();
    return () => {
      cancelled = true;
      m.off("moveend", declutter);
      m.off("resize", declutter);
    };
  }, [ready, path, ticks]);

  // MapLibre's CSS makes its container position: relative, so the sizing lives on a wrapper.
  return (
    <div className="absolute inset-0">
      <div ref={box} role="region" aria-label={t("mapLabel")} className="h-full w-full" />
    </div>
  );
}
