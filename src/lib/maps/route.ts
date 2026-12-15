/**
 * Route request and response shapes, shared by the browser and /api/route.
 * Pure: no keys, no I/O. Distances come from openrouteservice in metres;
 * this file only converts and validates them.
 */
import { z } from "zod";

/** Product limit from BRIEF.md (openrouteservice itself allows 50 waypoints). */
export const MAX_STOPS = 10;
export const PLACE_TEXT_MAX = 120;
/** Characters before place suggestions are requested. */
export const PLACE_QUERY_MIN = 3;

const latLng = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) });
export type LatLng = z.infer<typeof latLng>;

/** `at` is set when the place was picked from suggestions; otherwise the server looks the text up. */
export const placeSchema = z.object({
  text: z.string().trim().min(1).max(PLACE_TEXT_MAX),
  at: latLng.optional(),
});

export const routeRequestSchema = z
  .object({
    places: z.array(placeSchema).min(2).max(MAX_STOPS + 2),
    locale: z.enum(["pt-BR", "es", "en"]),
  })
  .strict();
export type RouteRequest = z.infer<typeof routeRequestSchema>;
export type PlaceQuery = z.infer<typeof placeSchema>;

export const routeResultSchema = z.object({
  legs: z.array(z.object({ distanceKm: z.number().nonnegative(), start: latLng, end: latLng })).min(1),
  totalKm: z.number().nonnegative(),
  polyline: z.string(),
  /** Share of the distance read as city from the route's speeds (0 to 1); null when the route has no usable steps. */
  cityShare: z.number().min(0).max(1).nullable(),
});
export type RouteResult = z.infer<typeof routeResultSchema>;

export type RouteErrorCode = "invalid" | "rate-limited" | "not-configured" | "not-found" | "unavailable";

export const placeQuerySchema = z
  .object({ q: z.string().trim().min(PLACE_QUERY_MIN).max(PLACE_TEXT_MAX), locale: z.enum(["pt-BR", "es", "en"]) })
  .strict();
export type PlaceQueryRequest = z.infer<typeof placeQuerySchema>;

export const suggestionSchema = z.object({ label: z.string().max(300), at: latLng });
export type Suggestion = z.infer<typeof suggestionSchema>;
export const suggestionsSchema = z.object({ suggestions: z.array(suggestionSchema).max(10) });

/** Metres to km with one decimal, the precision shown in the UI. */
export function metresToKm(metres: number): number {
  return Math.round(metres / 100) / 10;
}

/** Total from the unrounded leg metres, so rounding each leg does not add up errors. */
export function totalKm(legMetres: number[]): number {
  return metresToKm(legMetres.reduce((sum, m) => sum + m, 0));
}

/** Assumption (approved 2026-12-14), registered in ../estimate/sources.ts. */
export const CITY_MAX_KMH = 60;

/** Assumption: a shorter fast stretch is an urban avenue, not a highway. */
export const HIGHWAY_MIN_METRES = 10_000;

/**
 * City share from the route itself. Highway is an unbroken run of at least
 * HIGHWAY_MIN_METRES whose steps average more than CITY_MAX_KMH, as the route
 * service models them; everything else is city. Null when no step has both a
 * distance and a duration.
 */
export function cityShareFromSteps(steps: { distance: number; duration: number }[]): number | null {
  let highway = 0;
  let run = 0;
  let total = 0;
  const endRun = () => {
    if (run >= HIGHWAY_MIN_METRES) highway += run;
    run = 0;
  };
  for (const { distance, duration } of steps) {
    if (!(distance > 0 && duration > 0)) continue;
    total += distance;
    if (Math.round((distance / duration) * 3.6) > CITY_MAX_KMH) run += distance;
    else endRun();
  }
  endRun();
  return total > 0 ? (total - highway) / total : null;
}

/**
 * Decodes Google's encoded polyline format (precision 5) into points.
 * https://developers.google.com/maps/documentation/utilities/polylinealgorithm
 */
export function decodePolyline(encoded: string): LatLng[] {
  const points: LatLng[] = [];
  let index = 0;
  let lat = 0;
  let lng = 0;
  const next = (): number | null => {
    let result = 0;
    let shift = 0;
    let byte: number;
    do {
      if (index >= encoded.length) return null;
      byte = encoded.charCodeAt(index++) - 63;
      if (byte < 0 || byte > 63) return null;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && shift < 35);
    return result & 1 ? ~(result >> 1) : result >> 1;
  };
  while (index < encoded.length) {
    const dLat = next();
    const dLng = next();
    if (dLat === null || dLng === null) return [];
    lat += dLat;
    lng += dLng;
    points.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return points;
}
