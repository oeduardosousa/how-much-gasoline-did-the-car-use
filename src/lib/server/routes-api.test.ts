import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/route/route";
import { buildRoutesBody, computeRoute, ROUTES_FIELD_MASK, RoutesError } from "./routes-api";
import type { RouteRequest } from "../maps/route";

const request: RouteRequest = {
  places: [{ text: "São Paulo, SP", placeId: "ChIJ0WGkg4FEzpQRrlsz_whLqZs" }, { text: "Campinas" }, { text: "Santos" }],
  locale: "pt-BR",
};

const at = (latitude: number, longitude: number) => ({ latLng: { latitude, longitude } });
/** Shape of a real Compute Routes answer for the field mask the app sends. */
const googleAnswer = {
  routes: [
    {
      legs: [
        { distanceMeters: 95_349, startLocation: at(-23.55, -46.63), endLocation: at(-22.9, -47.06) },
        { distanceMeters: 162_010, startLocation: at(-22.9, -47.06), endLocation: at(-23.96, -46.33) },
      ],
      polyline: { encodedPolyline: "_p~iF~ps|U_ulLnnqC" },
    },
  ],
};

function fakeFetch(status: number, body: unknown) {
  return vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    void url;
    void init;
    return new Response(typeof body === "string" ? body : JSON.stringify(body), { status });
  });
}

describe("buildRoutesBody", () => {
  it("stays in the Essentials SKU", () => {
    const body = buildRoutesBody(request);
    expect(body.routingPreference).toBe("TRAFFIC_UNAWARE");
    expect(body).not.toHaveProperty("optimizeWaypointOrder");
    expect(body).not.toHaveProperty("extraComputations");
    expect(body).not.toHaveProperty("routeModifiers");
    expect(body.computeAlternativeRoutes).toBe(false);
    expect(body.intermediates).toHaveLength(1);
  });

  it("sends a place id when there is one, the typed text otherwise", () => {
    const body = buildRoutesBody(request);
    expect(body.origin).toEqual({ placeId: "ChIJ0WGkg4FEzpQRrlsz_whLqZs" });
    expect(body.intermediates[0]).toEqual({ address: "Campinas" });
    expect(body.destination).toEqual({ address: "Santos" });
    expect(body.languageCode).toBe("pt-BR");
  });
});

describe("computeRoute", () => {
  it("returns per-leg and total km from Google's metres", async () => {
    const fetchImpl = fakeFetch(200, googleAnswer);
    const result = await computeRoute(request, { apiKey: "test-key", fetchImpl });
    expect(result.legs.map((l) => l.distanceKm)).toEqual([95.3, 162]);
    expect(result.totalKm).toBe(257.4);
    expect(result.legs[0].start).toEqual({ lat: -23.55, lng: -46.63 });
    expect(result.polyline).toBe("_p~iF~ps|U_ulLnnqC");

    const [, init] = fetchImpl.mock.calls[0];
    const headers = init!.headers as Record<string, string>;
    expect(headers["X-Goog-Api-Key"]).toBe("test-key");
    expect(headers["X-Goog-FieldMask"]).toBe(ROUTES_FIELD_MASK);
    expect(init!.signal).toBeInstanceOf(AbortSignal);
  });

  it("reads a leg with no distanceMeters as 0 m", async () => {
    const answer = structuredClone(googleAnswer);
    delete (answer.routes[0].legs[0] as { distanceMeters?: number }).distanceMeters;
    const result = await computeRoute(request, { apiKey: "k", fetchImpl: fakeFetch(200, answer) });
    expect(result.legs[0].distanceKm).toBe(0);
  });

  const failures: [string, number, unknown, RoutesError["code"]][] = [
    ["no route between the places", 200, {}, "not-found"],
    ["a place Google cannot resolve", 400, { error: { message: "secret detail" } }, "not-found"],
    ["quota used up", 429, { error: { status: "RESOURCE_EXHAUSTED" } }, "unavailable"],
    ["a refused key", 403, { error: { status: "PERMISSION_DENIED" } }, "unavailable"],
    ["a server error", 500, "oops", "unavailable"],
    ["a malformed answer", 200, { routes: [{ legs: [{ distanceMeters: "far" }] }] }, "unavailable"],
    ["a non-JSON answer", 200, "<html>", "unavailable"],
    ["the wrong number of legs", 200, { routes: [{ legs: googleAnswer.routes[0].legs.slice(0, 1) }] }, "not-found"],
  ];
  it.each(failures)("maps %s to %s", async (_, status, body, code) => {
    await expect(computeRoute(request, { apiKey: "k", fetchImpl: fakeFetch(status, body) })).rejects.toMatchObject({ code });
  });

  it("fails as not-configured without a key, before any request", async () => {
    const fetchImpl = fakeFetch(200, googleAnswer);
    await expect(computeRoute(request, { apiKey: "", fetchImpl })).rejects.toMatchObject({ code: "not-configured" });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("times out", async () => {
    const hang = vi.fn(
      (_url: string | URL | Request, init?: RequestInit) =>
        new Promise<Response>((_, reject) => init!.signal!.addEventListener("abort", () => reject(init!.signal!.reason))),
    );
    await expect(computeRoute(request, { apiKey: "k", fetchImpl: hang, timeoutMs: 10 })).rejects.toMatchObject({ code: "unavailable" });
  });
});

describe("POST /api/route", () => {
  afterEach(() => vi.unstubAllGlobals());

  function post(body: unknown, headers: Record<string, string> = {}) {
    return POST(
      new Request("http://localhost/api/route", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": `198.51.100.${Math.floor(Math.random() * 250)}`, ...headers },
        body: typeof body === "string" ? body : JSON.stringify(body),
      }),
    );
  }

  it("refuses invalid bodies without calling Google", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    expect((await post("not json")).status).toBe(400);
    expect((await post({ places: [{ text: "A" }], locale: "en" })).status).toBe(400);
    expect((await post("x".repeat(5_000))).status).toBe(400);
    expect((await post(request, { "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("answers 503 not-configured when the server key is missing", async () => {
    vi.stubEnv("GOOGLE_ROUTES_SERVER_KEY", "");
    const response = await post(request);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "not-configured" });
    vi.unstubAllEnvs();
  });

  it("rate-limits one visitor and never echoes Google's error text", async () => {
    vi.stubEnv("GOOGLE_ROUTES_SERVER_KEY", "k");
    vi.stubGlobal("fetch", fakeFetch(400, { error: { message: "secret detail" } }));
    const visitor = { "x-forwarded-for": "192.0.2.99" };
    const first = await post(request, visitor);
    expect(first.status).toBe(422);
    expect(await first.text()).not.toContain("secret");
    for (let i = 0; i < 5; i++) await post(request, visitor);
    const limited = await post(request, visitor);
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toBeTruthy();
    vi.unstubAllEnvs();
  });
});
