"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { decodePolyline, type RouteResult } from "@/lib/maps/route";
import { loadMaps, MAP_ID } from "@/lib/maps/loader";

const INK = "#141412";
const BOARD = "#F3F0E8";

function pin(n: number): HTMLElement {
  const el = document.createElement("span");
  el.textContent = String(n);
  el.style.cssText = `display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:${INK};color:${BOARD};border:2px solid ${BOARD};font:600 13px/1 Archivo,Arial,sans-serif;font-variant-numeric:tabular-nums`;
  return el;
}

/**
 * The Google map with the route line and numbered stops. One map per mount
 * (one billed map load); later routes only redraw the overlays. Calls
 * onError when Maps cannot load, so the caller can show the distances alone.
 */
export function GoogleMap({ route, onError }: { route: RouteResult; onError: () => void }) {
  const t = useTranslations("route");
  const locale = useLocale();
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const overlays = useRef<{ setMap: (m: google.maps.Map | null) => void }[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await loadMaps(locale);
        const { Map } = (await google.maps.importLibrary("maps")) as google.maps.MapsLibrary;
        if (cancelled || !box.current || map.current) return;
        map.current = new Map(box.current, {
          mapId: MAP_ID,
          disableDefaultUI: true,
          zoomControl: true,
          gestureHandling: "cooperative",
          clickableIcons: false,
        });
        setReady(true);
      } catch {
        if (!cancelled) onError();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [locale, onError]);

  useEffect(() => {
    const m = map.current;
    if (!ready || !m) return;
    let cancelled = false;
    (async () => {
      try {
        const { AdvancedMarkerElement } = (await google.maps.importLibrary("marker")) as google.maps.MarkerLibrary;
        if (cancelled) return;
        overlays.current.forEach((o) => o.setMap(null));
        const stops = [route.legs[0].start, ...route.legs.map((leg) => leg.end)];
        const path = decodePolyline(route.polyline);
        const line = new google.maps.Polyline({ path, strokeColor: INK, strokeOpacity: 1, strokeWeight: 4, map: m });
        const markers = stops.map((position, i) => {
          const marker = new AdvancedMarkerElement({ position, content: pin(i + 1), title: t("stopMarker", { n: i + 1 }) });
          marker.map = m;
          return { setMap: (to: google.maps.Map | null) => (marker.map = to) };
        });
        overlays.current = [line, ...markers];
        const bounds = new google.maps.LatLngBounds();
        [...path, ...stops].forEach((p) => bounds.extend(p));
        m.fitBounds(bounds, 32);
      } catch {
        if (!cancelled) onError();
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ready, route, onError, t]);

  return <div ref={box} role="region" aria-label={t("mapLabel")} className="h-full w-full" />;
}
