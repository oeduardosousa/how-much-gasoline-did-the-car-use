/**
 * Route request and response shapes, shared by the browser and /api/route.
 * Pure: no keys, no I/O. Distances come from Google's Routes API in metres;
 * this file only converts and validates them.
 */
import { z } from "zod";

/** More than 10 intermediate stops moves Compute Routes from Essentials to Pro. */
export const MAX_STOPS = 10;
export const PLACE_TEXT_MAX = 120;
/** Google place ids are URL-safe base64-ish strings; this bounds them, it does not parse them. */
const PLACE_ID = /^[A-Za-z0-9_-]{10,400}$/;

export const placeSchema = z.object({
  text: z.string().trim().min(1).max(PLACE_TEXT_MAX),
  placeId: z.string().regex(PLACE_ID).optional(),
});

export const routeRequestSchema = z
  .object({
    places: z.array(placeSchema).min(2).max(MAX_STOPS + 2),
    locale: z.enum(["pt-BR", "es", "en"]),
  })
  .strict();
export type RouteRequest = z.infer<typeof routeRequestSchema>;
export type PlaceQuery = z.infer<typeof placeSchema>;

const latLng = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) });
export type LatLng = z.infer<typeof latLng>;

export const routeResultSchema = z.object({
  legs: z.array(z.object({ distanceKm: z.number().nonnegative(), start: latLng, end: latLng })).min(1),
  totalKm: z.number().nonnegative(),
  polyline: z.string(),
});
export type RouteResult = z.infer<typeof routeResultSchema>;

export type RouteErrorCode = "invalid" | "rate-limited" | "not-configured" | "not-found" | "unavailable";

/** Metres to km with one decimal, the precision shown in the UI. */
export function metresToKm(metres: number): number {
  return Math.round(metres / 100) / 10;
}

/** Total from the unrounded leg metres, so rounding each leg does not add up errors. */
export function totalKm(legMetres: number[]): number {
  return metresToKm(legMetres.reduce((sum, m) => sum + m, 0));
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
