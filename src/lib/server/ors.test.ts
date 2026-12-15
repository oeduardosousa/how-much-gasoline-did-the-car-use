import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/route/route";
import { GET } from "@/app/api/places/route";
import { buildDirectionsBody, clearSuggestionCache, computeRoute, ORS_BASE, suggestPlaces, type OrsError } from "./ors";
import { clearCepCache } from "./viacep";
import type { RouteRequest } from "../maps/route";

const SP = { lat: -23.55, lng: -46.63 };
const CAMPINAS = { lat: -22.9, lng: -47.06 };
const SANTOS = { lat: -23.96, lng: -46.33 };

const request: RouteRequest = {
  places: [{ text: "São Paulo, SP", at: SP }, { text: "Campinas" }, { text: "Santos", at: SANTOS }],
  locale: "pt-BR",
};

/** Shape of a Pelias (openrouteservice geocoding) answer. */
const pelias = (...places: [string, { lat: number; lng: number }][]) => ({
  type: "FeatureCollection",
  features: places.map(([label, p]) => ({ type: "Feature", geometry: { type: "Point", coordinates: [p.lng, p.lat] }, properties: { label } })),
});

/** Shape of a Directions v2 JSON answer (summary, segments, encoded geometry). */
const directions = {
  routes: [
    {
      summary: { distance: 257_359, duration: 11_000 },
      segments: [
        // 36 km/h (city) and 90 km/h (highway).
        { distance: 95_349, duration: 4_000, steps: [{ distance: 4_000, duration: 400 }] },
        { distance: 162_010, duration: 7_000, steps: [{ distance: 12_000, duration: 480 }] },
      ],
      geometry: "_p~iF~ps|U_ulLnnqC",
      way_points: [0, 1, 2],
    },
  ],
};

type Reply = { status: number; body: unknown };
/** Routes requests by URL: Pelias search, autocomplete, or directions. */
function fakeOrs(replies: { search?: Reply; autocomplete?: Reply; directions?: Reply }) {
  return vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    void init;
    const url = String(input);
    const reply = url.includes("/pelias/v1/search")
      ? replies.search
      : url.includes("/pelias/v1/autocomplete")
        ? replies.autocomplete
        : replies.directions;
    if (!reply) throw new Error(`unexpected ${url}`);
    return new Response(typeof reply.body === "string" ? reply.body : JSON.stringify(reply.body), { status: reply.status });
  });
}

beforeEach(() => {
  clearSuggestionCache();
  clearCepCache();
});

describe("buildDirectionsBody", () => {
  it("sends lng,lat pairs in order, in metres, for the driving profile", () => {
    const body = buildDirectionsBody([SP, CAMPINAS, SANTOS], "pt-BR");
    expect(body.coordinates).toEqual([
      [SP.lng, SP.lat],
      [CAMPINAS.lng, CAMPINAS.lat],
      [SANTOS.lng, SANTOS.lat],
    ]);
    expect(body.units).toBe("m");
    expect(body.language).toBe("pt");
    expect(body).not.toHaveProperty("alternative_routes");
  });
});

describe("computeRoute", () => {
  it("looks up typed places, then returns per-leg and total km", async () => {
    const fetchImpl = fakeOrs({ search: { status: 200, body: pelias(["Campinas, SP, Brasil", CAMPINAS]) }, directions: { status: 200, body: directions } });
    const result = await computeRoute(request, { apiKey: "test-key", fetchImpl });
    expect(result.legs.map((l) => l.distanceKm)).toEqual([95.3, 162]);
    expect(result.totalKm).toBe(257.4);
    expect(result.legs[1]).toMatchObject({ start: CAMPINAS, end: SANTOS });
    expect(result.polyline).toBe("_p~iF~ps|U_ulLnnqC");
    expect(result.cityShare).toBe(0.25);

    // One lookup, only for the place typed without picking a suggestion.
    const urls = fetchImpl.mock.calls.map(([u]) => String(u));
    expect(urls.filter((u) => u.includes("/pelias/v1/search"))).toHaveLength(1);
    const search = new URL(urls.find((u) => u.includes("/pelias/v1/search"))!);
    expect(search.origin).toBe(ORS_BASE);
    expect(search.searchParams.get("text")).toBe("Campinas");
    expect(search.searchParams.get("size")).toBe("1");
    expect(search.searchParams.get("lang")).toBe("pt");

    const [dirUrl, dirInit] = fetchImpl.mock.calls.find(([u]) => String(u).includes("/directions/"))!;
    expect(String(dirUrl)).toBe(`${ORS_BASE}/openrouteservice/v2/directions/driving-car/json`);
    expect((dirInit!.headers as Record<string, string>).Authorization).toBe("test-key");
    expect(JSON.parse(String(dirInit!.body)).coordinates[1]).toEqual([CAMPINAS.lng, CAMPINAS.lat]);
    expect(dirInit!.signal).toBeInstanceOf(AbortSignal);
  });

  it("reads a segment with no distance as 0 m", async () => {
    const answer = structuredClone(directions);
    delete (answer.routes[0].segments[0] as { distance?: number }).distance;
    const fetchImpl = fakeOrs({ search: { status: 200, body: pelias(["Campinas", CAMPINAS]) }, directions: { status: 200, body: answer } });
    expect((await computeRoute(request, { apiKey: "k", fetchImpl })).legs[0].distanceKm).toBe(0);
  });

  const lookupOk = { status: 200, body: pelias(["Campinas", CAMPINAS]) };
  const failures: [string, { search?: Reply; directions?: Reply }, OrsError["code"]][] = [
    ["a typed place that is not found", { search: { status: 200, body: pelias() } }, "not-found"],
    ["no route between the places (2009)", { search: lookupOk, directions: { status: 404, body: { error: { code: 2009, message: "secret" } } } }, "not-found"],
    ["a point far from any road (2010)", { search: lookupOk, directions: { status: 404, body: { error: { code: 2010 } } } }, "not-found"],
    ["a route over the distance limit (2004)", { search: lookupOk, directions: { status: 400, body: { error: { code: 2004 } } } }, "not-found"],
    ["a bad request on our side (2003)", { search: lookupOk, directions: { status: 400, body: { error: { code: 2003 } } } }, "unavailable"],
    ["the daily limit used up", { search: lookupOk, directions: { status: 429, body: { error: "Rate limit exceeded" } } }, "unavailable"],
    ["a refused key", { search: { status: 403, body: { error: "Access to this API has been disallowed" } } }, "unavailable"],
    ["a server error", { search: lookupOk, directions: { status: 503, body: "oops" } }, "unavailable"],
    ["a malformed answer", { search: lookupOk, directions: { status: 200, body: { routes: [{ segments: [{ distance: "far" }] }] } } }, "unavailable"],
    ["the wrong number of legs", { search: lookupOk, directions: { status: 200, body: { routes: [{ segments: [{ distance: 1 }] }] } } }, "unavailable"],
    ["a non-JSON answer", { search: lookupOk, directions: { status: 200, body: "<html>" } }, "unavailable"],
  ];
  it.each(failures)("maps %s to %s", async (_, replies, code) => {
    await expect(computeRoute(request, { apiKey: "k", fetchImpl: fakeOrs(replies) })).rejects.toMatchObject({ code });
  });

  it("fails as not-configured without a key, before any request", async () => {
    const fetchImpl = fakeOrs({});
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

describe("suggestPlaces", () => {
  it("returns up to 5 labelled places inside South America, and caches them", async () => {
    const many = pelias(...Array.from({ length: 8 }, (_, i) => [`Campinas ${i}, SP, Brasil`, CAMPINAS] as [string, typeof CAMPINAS]));
    const fetchImpl = fakeOrs({ autocomplete: { status: 200, body: many } });
    const first = await suggestPlaces({ q: "Campinas", locale: "pt-BR" }, { apiKey: "k", fetchImpl });
    expect(first).toHaveLength(5);
    expect(first[0]).toEqual({ label: "Campinas 0, SP, Brasil", at: CAMPINAS });
    const url = new URL(String(fetchImpl.mock.calls[0][0]));
    expect(url.pathname).toBe("/pelias/v1/autocomplete");
    expect(url.searchParams.get("boundary.rect.min_lat")).toBe("-56");
    expect(url.searchParams.get("boundary.country")?.split(",")).toEqual(expect.arrayContaining(["BRA", "ARG", "URY", "PRY"]));
    expect(url.searchParams.get("boundary.country")).not.toMatch(/PAN/);
    expect(url.searchParams.get("lang")).toBe("pt");

    // Cached per language: same words, same language → no new request; another language → one more.
    await suggestPlaces({ q: "campinas", locale: "pt-BR" }, { apiKey: "k", fetchImpl });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    await suggestPlaces({ q: "Campinas", locale: "es" }, { apiKey: "k", fetchImpl });
    expect(fetchImpl).toHaveBeenCalledTimes(2);
    expect(new URL(String(fetchImpl.mock.calls[1][0])).searchParams.get("lang")).toBe("es");
  });

  it("drops features without a label and rejects malformed answers", async () => {
    const noLabel = { features: [{ geometry: { coordinates: [-47, -22] }, properties: {} }] };
    expect(await suggestPlaces({ q: "abc", locale: "en" }, { apiKey: "k", fetchImpl: fakeOrs({ autocomplete: { status: 200, body: noLabel } }) })).toEqual([]);
    const bad = { features: [{ geometry: { coordinates: [999, 0] }, properties: { label: "x" } }] };
    await expect(suggestPlaces({ q: "abd", locale: "en" }, { apiKey: "k", fetchImpl: fakeOrs({ autocomplete: { status: 200, body: bad } }) })).rejects.toMatchObject({
      code: "unavailable",
    });
  });
});

describe("Brazilian address labels", () => {
  const properties = {
    layer: "address",
    name: "Rua Numa Nogueira 16",
    county: "Belo Horizonte",
    region_a: "MG",
    country: "Brasil",
    country_a: "BRA",
    postalcode: "31840-400",
    label: "Rua Numa Nogueira 16, Venda Nova, MG, Brasil",
  };
  const feature = (extra: object = {}) => ({ geometry: { coordinates: [-43.93, -19.84] }, properties: { ...properties, ...extra } });
  const floramar = { cep: "31840-400", bairro: "Floramar", localidade: "Belo Horizonte", uf: "MG" };

  /** The geocoder answers with "features"; ViaCEP with "cep" (null: it is down). */
  const services = (features: object[], cep: object | null = floramar) =>
    vi.fn(async (input: string | URL | Request) => {
      if (!String(input).startsWith("https://viacep.com.br/")) return new Response(JSON.stringify({ features }));
      if (!cep) throw new Error("offline");
      return new Response(JSON.stringify(cep));
    });
  const ask = async (fetchImpl: ReturnType<typeof services>) =>
    (await suggestPlaces({ q: "Rua Numa Nogueira 16", locale: "pt-BR" }, { apiKey: "k", fetchImpl })).map((s) => s.label);
  const cepCalls = (fetchImpl: ReturnType<typeof services>) => fetchImpl.mock.calls.map(([u]) => String(u)).filter((u) => u.includes("viacep"));

  it("names the neighbourhood and city from the postcode, sending only its digits", async () => {
    const fetchImpl = services([feature()]);
    expect(await ask(fetchImpl)).toEqual(["Rua Numa Nogueira 16, Floramar, Belo Horizonte, MG, Brasil"]);
    expect(cepCalls(fetchImpl)).toEqual(["https://viacep.com.br/ws/31840400/json/"]);
  });

  it.each([
    ["there is no postcode", { postalcode: undefined }, floramar],
    ["the postcode is unknown", {}, { erro: "true" }],
    ["the postcode covers the whole city", {}, { ...floramar, bairro: "" }],
    ["the postcode belongs to another city", {}, { ...floramar, localidade: "Contagem" }],
  ])("shows the city alone when %s", async (_, extra, cep) => {
    expect(await ask(services([feature(extra)], cep))).toEqual(["Rua Numa Nogueira 16, Belo Horizonte, MG, Brasil"]);
  });

  it("shows the city while the postcode service is down, and asks again later", async () => {
    const fetchImpl = services([feature()], null);
    expect(await ask(fetchImpl)).toEqual(["Rua Numa Nogueira 16, Belo Horizonte, MG, Brasil"]);
    await ask(fetchImpl);
    expect(cepCalls(fetchImpl)).toHaveLength(2);
  });

  it("keeps the geocoder's label for cities and places outside Brazil", async () => {
    const fetchImpl = services([feature({ layer: "locality", label: "Campinas, SP, Brasil" }), feature({ country_a: "ARG", label: "Florida, Buenos Aires, Argentina" })]);
    expect(await ask(fetchImpl)).toEqual(["Campinas, SP, Brasil", "Florida, Buenos Aires, Argentina"]);
    expect(cepCalls(fetchImpl)).toEqual([]);
  });
});

describe("API routes", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
  const ip = () => `198.51.100.${Math.floor(Math.random() * 250)}`;

  function postRoute(body: unknown, headers: Record<string, string> = {}) {
    return POST(
      new Request("http://localhost/api/route", {
        method: "POST",
        headers: { "content-type": "application/json", "x-forwarded-for": ip(), ...headers },
        body: typeof body === "string" ? body : JSON.stringify(body),
      }),
    );
  }

  it("POST /api/route refuses invalid bodies without calling the service", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    expect((await postRoute("not json")).status).toBe(400);
    expect((await postRoute({ places: [{ text: "A" }], locale: "en" })).status).toBe(400);
    expect((await postRoute({ places: [{ text: "A", at: { lat: 99, lng: 0 } }, { text: "B" }], locale: "en" })).status).toBe(400);
    expect((await postRoute("x".repeat(5_000))).status).toBe(400);
    expect((await postRoute(request, { "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("POST /api/route answers 503 not-configured without a key", async () => {
    vi.stubEnv("ORS_API_KEY", "");
    const response = await postRoute(request);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "not-configured" });
  });

  it("POST /api/route rate-limits one visitor and never echoes the service's error text", async () => {
    vi.stubEnv("ORS_API_KEY", "k");
    vi.stubGlobal("fetch", fakeOrs({ search: { status: 200, body: pelias(["Campinas", CAMPINAS]) }, directions: { status: 404, body: { error: { code: 2009, message: "secret detail" } } } }));
    const visitor = { "x-forwarded-for": "192.0.2.99" };
    const first = await postRoute(request, visitor);
    expect(first.status).toBe(422);
    expect(await first.text()).not.toContain("secret");
    for (let i = 0; i < 5; i++) await postRoute(request, visitor);
    const limited = await postRoute(request, visitor);
    expect(limited.status).toBe(429);
    expect(limited.headers.get("Retry-After")).toBeTruthy();
  });

  it("GET /api/places validates the query and hides the key", async () => {
    vi.stubEnv("ORS_API_KEY", "server-secret");
    vi.stubGlobal("fetch", fakeOrs({ autocomplete: { status: 200, body: pelias(["Santos, SP, Brasil", SANTOS]) } }));
    const get = (q: string, locale = "pt-BR") =>
      GET(new Request(`http://localhost/api/places?${new URLSearchParams({ q, locale })}`, { headers: { "x-forwarded-for": ip() } }));
    expect((await get("ab")).status).toBe(400);
    expect((await get("x".repeat(121))).status).toBe(400);
    expect((await get("Santos", "fr")).status).toBe(400);
    const ok = await get("Santos");
    const text = await ok.text();
    expect(ok.status).toBe(200);
    expect(JSON.parse(text)).toEqual({ suggestions: [{ label: "Santos, SP, Brasil", at: SANTOS }] });
    expect(text).not.toContain("server-secret");
  });
});
