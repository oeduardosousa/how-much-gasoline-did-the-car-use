"use client";

import { useCallback, useState, type CSSProperties } from "react";
import { useTranslations } from "next-intl";
import type { MapTicks } from "./RouteMapView";
import { RouteMapView, shortPlace } from "./RouteMapView";
import type { RouteState } from "./RouteStep";

const START = 7;
const SPAN = 86;

/**
 * The trip across the top of the page: the real route on a map once it is
 * found, otherwise a straight road between the places (or the typed distance).
 * After a result, both carry the litre ticks.
 */
export function TripStrip({
  route,
  manualKm,
  kmLabel,
  ticks,
}: {
  route: RouteState;
  /** The typed distance, already formatted, when it is valid. */
  manualKm: string | null;
  kmLabel: (km: number) => string;
  ticks: MapTicks | null;
}) {
  const t = useTranslations("trip");
  const [failedFor, setFailedFor] = useState<object | null>(null);
  const found = route.mode === "route" && route.status === "done" ? route.route : null;
  const onMapError = useCallback(() => setFailedFor(found), [found]);
  const showMap = found !== null && failedFor !== found;

  const legLabels = found ? found.legs.map((leg) => kmLabel(leg.distanceKm)) : [];

  return (
    <div className="strip-frame">
      <div className={`strip ${showMap ? "has-map" : ""}`}>
        {showMap ? (
          <RouteMapView route={found} legLabels={legLabels} ticks={ticks} onError={onMapError} />
        ) : (
          <Schematic route={route} found={found} manualKm={manualKm} legLabels={legLabels} ticks={ticks} />
        )}
        {showMap && <p className="strip-credit max-sm:hidden">{t("credit")}</p>}
      </div>
      {showMap && <p className="strip-credit sm:hidden">{t("credit")}</p>}
      {found && !showMap && <p className="small muted mt-2">{t("mapUnavailable")}</p>}
    </div>
  );
}

function Schematic({
  route,
  found,
  manualKm,
  legLabels,
  ticks,
}: {
  route: RouteState;
  found: RouteState["route"];
  manualKm: string | null;
  legLabels: string[];
  ticks: MapTicks | null;
}) {
  const t = useTranslations("trip");
  const manual = route.mode === "manual";
  const places = manual ? [route.places[0], route.places[route.places.length - 1]] : route.places;
  const last = places.length - 1;

  // Stops sit by distance once the route is known, evenly before that.
  const at: number[] = found
    ? found.legs.reduce<number[]>((acc, leg) => [...acc, acc[acc.length - 1] + (found.totalKm > 0 ? leg.distanceKm / found.totalKm : 1 / found.legs.length)], [0])
    : places.map((_, i) => i / last);
  const x = (f: number) => `${START + SPAN * f}%`;
  const solid = found !== null || manualKm !== null;
  const legs = found ? legLabels : manualKm !== null ? [manualKm] : [];

  return (
    <div className="schematic" aria-hidden="true">
      <div className={`road ${solid ? "" : "is-empty"}`} />
      {legs.map((label, i) => (
        <span key={`leg-${i}`} className={`leg num ${legs.length > 1 ? "is-minor" : ""}`} style={{ left: x((at[i] + at[i + 1]) / 2) }}>
          {label}
        </span>
      ))}
      {ticks?.marks.map((mark, i) => (
        <span
          key={`${ticks.key}-${mark.label}`}
          className={`tick tick-in num ${mark.minor ? "is-minor" : ""}`}
          style={{ left: x(mark.at), "--i": i } as CSSProperties}
        >
          <span>{mark.label}</span>
        </span>
      ))}
      {places.map((place, i) => {
        const kind = i === 0 ? "is-start" : i === last ? "is-end" : "is-stop";
        const name = shortPlace(place.name);
        return (
          <span key={place.id}>
            <span className={`dot ${kind}`} style={{ left: x(at[i] ?? i / last) }} />
            <span
              className={`place ${kind} ${name ? "" : "is-placeholder"}`}
              style={kind === "is-stop" ? { left: x(at[i] ?? i / last) } : undefined}
            >
              {name || (i === 0 ? t("start") : i === last ? t("end") : t("stop", { n: i }))}
            </span>
          </span>
        );
      })}
    </div>
  );
}
