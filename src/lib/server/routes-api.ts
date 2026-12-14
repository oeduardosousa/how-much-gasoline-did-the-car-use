/**
 * Google Routes API (Compute Routes), server side. Every request stays in the
 * Essentials SKU: at most 10 intermediates, TRAFFIC_UNAWARE, no waypoint
 * optimisation, tolls or traffic polylines. See docs/google-setup.md.
 */
import "server-only";
import { z } from "zod";
import { metresToKm, totalKm, type PlaceQuery, type RouteRequest, type RouteResult } from "../maps/route";

export const ROUTES_URL = "https://routes.googleapis.com/directions/v2:computeRoutes";
export const ROUTES_TIMEOUT_MS = 8_000;
/** Only what the app shows. Fewer fields, smaller and faster responses. */
export const ROUTES_FIELD_MASK = [
  "routes.legs.distanceMeters",
  "routes.legs.startLocation",
  "routes.legs.endLocation",
  "routes.polyline.encodedPolyline",
].join(",");

export class RoutesError extends Error {
  constructor(public code: "not-configured" | "not-found" | "unavailable") {
    super(`routes: ${code}`);
  }
}

const location = z.object({ latLng: z.object({ latitude: z.number(), longitude: z.number() }) });
const responseSchema = z.object({
  routes: z
    .array(
      z.object({
        // proto3 JSON drops zero values, so a 0 m leg arrives without distanceMeters.
        legs: z.array(z.object({ distanceMeters: z.number().nonnegative().default(0), startLocation: location, endLocation: location })),
        polyline: z.object({ encodedPolyline: z.string() }).optional(),
      }),
    )
    .optional(),
});

function waypoint(place: PlaceQuery) {
  return place.placeId ? { placeId: place.placeId } : { address: place.text };
}

export function buildRoutesBody({ places, locale }: RouteRequest) {
  return {
    origin: waypoint(places[0]),
    destination: waypoint(places[places.length - 1]),
    intermediates: places.slice(1, -1).map(waypoint),
    travelMode: "DRIVE",
    routingPreference: "TRAFFIC_UNAWARE",
    computeAlternativeRoutes: false,
    polylineQuality: "OVERVIEW",
    polylineEncoding: "ENCODED_POLYLINE",
    languageCode: locale,
    regionCode: "br",
    units: "METRIC",
  };
}

export async function computeRoute(
  request: RouteRequest,
  { apiKey = process.env.GOOGLE_ROUTES_SERVER_KEY, fetchImpl = fetch, timeoutMs = ROUTES_TIMEOUT_MS } = {},
): Promise<RouteResult> {
  if (!apiKey) throw new RoutesError("not-configured");
  let response: Response;
  try {
    response = await fetchImpl(ROUTES_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask": ROUTES_FIELD_MASK,
      },
      body: JSON.stringify(buildRoutesBody(request)),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
  } catch {
    throw new RoutesError("unavailable");
  }
  // 400/404: Google could not resolve a place. Anything else (403 key, 429 quota, 5xx): unavailable.
  if (response.status === 400 || response.status === 404) throw new RoutesError("not-found");
  if (!response.ok) throw new RoutesError("unavailable");

  let parsed;
  try {
    parsed = responseSchema.safeParse(await response.json());
  } catch {
    throw new RoutesError("unavailable");
  }
  if (!parsed.success) throw new RoutesError("unavailable");
  const route = parsed.data.routes?.[0];
  if (!route || route.legs.length !== request.places.length - 1) throw new RoutesError("not-found");

  const point = (l: z.infer<typeof location>) => ({ lat: l.latLng.latitude, lng: l.latLng.longitude });
  return {
    legs: route.legs.map((leg) => ({ distanceKm: metresToKm(leg.distanceMeters), start: point(leg.startLocation), end: point(leg.endLocation) })),
    totalKm: totalKm(route.legs.map((leg) => leg.distanceMeters)),
    polyline: route.polyline?.encodedPolyline ?? "",
  };
}
