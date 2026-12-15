/**
 * openrouteservice (HeiGIT), server side: place suggestions, place lookup
 * and driving routes. Free plan only, which has no paid tier to fall into:
 * at the daily limit requests fail and the app falls back to typed distance.
 * Limits (2026-12-14): Directions 2,000/day, 40/min; Geocoding 3,000/day, 100/min.
 * Results © openrouteservice by HeiGIT | Data from OpenStreetMap (CC-BY-SA 4.0).
 * Brazilian address labels are completed with ViaCEP (see ./viacep).
 */
import "server-only";
import { z } from "zod";
import {
  cityShareFromSteps,
  metresToKm,
  totalKm,
  type LatLng,
  type PlaceQuery,
  type PlaceQueryRequest,
  type RouteRequest,
  type RouteResult,
  type Suggestion,
} from "../maps/route";
import { lookupCep } from "./viacep";

export const ORS_BASE = "https://api.heigit.org";
export const ORS_TIMEOUT_MS = 8_000;
const MAX_SUGGESTIONS = 5;
/** South America: Brazilian cars, trips that may cross into Mercosur neighbours. */
const BOUNDS = { min_lon: -82, min_lat: -56, max_lon: -34, max_lat: 13 } as const;
/** The rectangle alone also clips Central America ("Santos" offered Los Santos, Panamá); this keeps South America only. */
export const COUNTRIES = "BRA,ARG,URY,PRY,BOL,CHL,PER,COL,VEN,ECU,GUY,SUR,GUF";

export class OrsError extends Error {
  constructor(public code: "not-configured" | "not-found" | "unavailable") {
    super(`ors: ${code}`);
  }
}

type Options = { apiKey?: string; fetchImpl?: typeof fetch; timeoutMs?: number };

function key(options: Options): string {
  const apiKey = options.apiKey ?? process.env.ORS_API_KEY;
  if (!apiKey) throw new OrsError("not-configured");
  return apiKey;
}

async function getJson(url: string | URL, init: RequestInit, options: Options): Promise<{ status: number; body: unknown }> {
  const fetchImpl = options.fetchImpl ?? fetch;
  let response: Response;
  try {
    response = await fetchImpl(url, { ...init, signal: AbortSignal.timeout(options.timeoutMs ?? ORS_TIMEOUT_MS), cache: "no-store" });
  } catch {
    throw new OrsError("unavailable");
  }
  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    if (response.ok) throw new OrsError("unavailable");
  }
  return { status: response.status, body };
}

// --- Geocoding (Pelias) ---------------------------------------------------

const featuresSchema = z.object({
  features: z.array(
    z.object({
      geometry: z.object({ coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]).rest(z.number()) }),
      properties: z
        .object({
          label: z.string().optional(),
          name: z.string().optional(),
          layer: z.string().optional(),
          county: z.string().optional(),
          region_a: z.string().optional(),
          country: z.string().optional(),
          country_a: z.string().optional(),
          postalcode: z.string().optional(),
        })
        .loose(),
    }),
  ),
});

type Locale = RouteRequest["locale"];
/** Pelias language: labels come back as "Brasil" (pt), "Río de Janeiro, Brasil" (es) or "Brazil" (en). */
const PELIAS_LANG: Record<Locale, string> = { "pt-BR": "pt", es: "es", en: "en" };

function peliasUrl(path: "autocomplete" | "search", text: string, locale: Locale, apiKey: string, size?: number): URL {
  const url = new URL(`/pelias/v1/${path}`, ORS_BASE);
  url.searchParams.set("api_key", apiKey);
  url.searchParams.set("text", text);
  url.searchParams.set("lang", PELIAS_LANG[locale]);
  for (const [k, v] of Object.entries(BOUNDS)) url.searchParams.set(`boundary.rect.${k}`, String(v));
  url.searchParams.set("boundary.country", COUNTRIES);
  if (size) url.searchParams.set("size", String(size));
  return url;
}

function parseFeatures(body: unknown) {
  const parsed = featuresSchema.safeParse(body);
  if (!parsed.success) throw new OrsError("unavailable");
  return parsed.data.features;
}

type Feature = ReturnType<typeof parseFeatures>[number];

function toSuggestion(f: Feature, label = f.properties.label ?? f.properties.name ?? ""): Suggestion {
  return { label: label.slice(0, 300), at: { lng: f.geometry.coordinates[0], lat: f.geometry.coordinates[1] } };
}

/** Places inside a city. Cities and states themselves keep the geocoder's label. */
const WITHIN_CITY = new Set(["address", "street", "venue"]);
const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/**
 * A Brazilian address as people write it: street, neighbourhood, city, state.
 * The geocoder's own label can name a district as the city ("Venda Nova" for a
 * street in Floramar, Belo Horizonte), so the city comes from "county" (the
 * município) and the neighbourhood from the postcode, when its city agrees.
 * "complete" is false when the postcode service did not answer.
 */
async function toLocalSuggestion(f: Feature, fetchImpl?: typeof fetch): Promise<{ suggestion: Suggestion; complete: boolean }> {
  const p = f.properties;
  const city = p.county?.replace(/ Municipality$/, "");
  if (p.country_a !== "BRA" || !WITHIN_CITY.has(p.layer ?? "") || !p.name || !city) {
    return { suggestion: toSuggestion(f), complete: true };
  }
  const cep = p.postalcode ? await lookupCep(p.postalcode, fetchImpl) : null;
  const neighbourhood = cep && fold(cep.localidade) === fold(city) ? cep.bairro : "";
  const label = [p.name, neighbourhood, city, p.region_a, p.country].filter(Boolean).join(", ");
  return { suggestion: toSuggestion(f, label), complete: cep !== undefined };
}

/** Tiny in-memory cache: popular places ("São Paulo") are typed by many visitors. */
const cache = new Map<string, { at: number; value: Suggestion[] }>();
const CACHE_MS = 60 * 60_000;
const CACHE_MAX = 500;

export function clearSuggestionCache() {
  cache.clear();
}

export async function suggestPlaces({ q, locale }: PlaceQueryRequest, options: Options = {}): Promise<Suggestion[]> {
  const apiKey = key(options);
  const cacheKey = `${locale}|${q.toLocaleLowerCase("pt-BR")}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;

  const { status, body } = await getJson(peliasUrl("autocomplete", q, locale, apiKey), { method: "GET" }, options);
  if (status < 200 || status >= 300) throw new OrsError("unavailable");
  const features = parseFeatures(body)
    .filter((f) => f.properties.label ?? f.properties.name)
    .slice(0, MAX_SUGGESTIONS);
  const found = await Promise.all(features.map((f) => toLocalSuggestion(f, options.fetchImpl)));
  const value = found.map((r) => r.suggestion);
  // Without the postcode service's answer, ask again next time.
  if (found.some((r) => !r.complete)) return value;
  cache.delete(cacheKey);
  cache.set(cacheKey, { at: Date.now(), value });
  while (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value!);
  return value;
}

/** Coordinates for a place typed but not picked from the suggestions. */
async function locate(place: PlaceQuery, locale: Locale, apiKey: string, options: Options): Promise<LatLng> {
  if (place.at) return place.at;
  const { status, body } = await getJson(peliasUrl("search", place.text, locale, apiKey, 1), { method: "GET" }, options);
  if (status < 200 || status >= 300) throw new OrsError("unavailable");
  const [first] = parseFeatures(body);
  if (!first) throw new OrsError("not-found");
  return toSuggestion(first).at;
}

// --- Directions -----------------------------------------------------------

const directionsSchema = z.object({
  routes: z
    .array(
      z.object({
        // JSON drops zero values, so a 0 m segment may arrive without a distance.
        segments: z.array(
          z.object({
            distance: z.number().nonnegative().default(0),
            steps: z
              .array(z.object({ distance: z.number().nonnegative().default(0), duration: z.number().nonnegative().default(0) }))
              .default([]),
          }),
        ),
        geometry: z.string().optional(),
      }),
    )
    .min(1),
});
const errorSchema = z.object({ error: z.object({ code: z.number() }).loose() }).loose();
/** 2004 limit exceeded (e.g. over 6,000 km), 2009 no route, 2010 point not on a road. */
const NOT_FOUND_CODES = new Set([2004, 2009, 2010]);

export function buildDirectionsBody(points: LatLng[], locale: RouteRequest["locale"]) {
  return {
    coordinates: points.map((p) => [p.lng, p.lat]),
    preference: "recommended",
    units: "m",
    // Language only affects instruction text, which the app does not show.
    language: locale === "pt-BR" ? "pt" : locale,
    // Per-segment (per-leg) distances come with the instruction data.
    instructions: true,
    maneuvers: false,
    geometry: true,
  };
}

export async function computeRoute(request: RouteRequest, options: Options = {}): Promise<RouteResult> {
  const apiKey = key(options);
  const points = await Promise.all(request.places.map((place) => locate(place, request.locale, apiKey, options)));

  const { status, body } = await getJson(
    new URL("/openrouteservice/v2/directions/driving-car/json", ORS_BASE),
    {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: apiKey },
      body: JSON.stringify(buildDirectionsBody(points, request.locale)),
    },
    options,
  );
  if (status < 200 || status >= 300) {
    const error = errorSchema.safeParse(body);
    if ((status === 400 || status === 404) && error.success && NOT_FOUND_CODES.has(error.data.error.code)) {
      throw new OrsError("not-found");
    }
    throw new OrsError("unavailable");
  }
  const parsed = directionsSchema.safeParse(body);
  if (!parsed.success) throw new OrsError("unavailable");
  const route = parsed.data.routes[0];
  if (route.segments.length !== points.length - 1) throw new OrsError("unavailable");

  const metres = route.segments.map((s) => s.distance);
  return {
    legs: metres.map((m, i) => ({ distanceKm: metresToKm(m), start: points[i], end: points[i + 1] })),
    totalKm: totalKm(metres),
    polyline: route.geometry ?? "",
    cityShare: cityShareFromSteps(route.segments.flatMap((s) => s.steps)),
  };
}
