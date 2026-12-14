import { describe, expect, it } from "vitest";
import { decodePolyline, MAX_STOPS, metresToKm, routeRequestSchema, totalKm } from "./route";

const place = (text: string) => ({ text });

describe("routeRequestSchema", () => {
  it("accepts origin, destination and up to 10 stops", () => {
    const places = Array.from({ length: MAX_STOPS + 2 }, (_, i) => place(`Cidade ${i}`));
    expect(routeRequestSchema.safeParse({ places, locale: "pt-BR" }).success).toBe(true);
  });

  it("refuses 11 stops, which would move the request to the Pro SKU", () => {
    const places = Array.from({ length: MAX_STOPS + 3 }, (_, i) => place(`Cidade ${i}`));
    expect(routeRequestSchema.safeParse({ places, locale: "pt-BR" }).success).toBe(false);
  });

  it("refuses fewer than two places, blank or long text, odd ids, unknown locales and extra keys", () => {
    const ok = [place("São Paulo"), place("Campinas")];
    expect(routeRequestSchema.safeParse({ places: [place("São Paulo")], locale: "en" }).success).toBe(false);
    expect(routeRequestSchema.safeParse({ places: [place("  "), place("Campinas")], locale: "en" }).success).toBe(false);
    expect(routeRequestSchema.safeParse({ places: [place("x".repeat(121)), place("Campinas")], locale: "en" }).success).toBe(false);
    expect(
      routeRequestSchema.safeParse({ places: [{ text: "A", placeId: "../../etc" }, place("B")], locale: "en" }).success,
    ).toBe(false);
    expect(routeRequestSchema.safeParse({ places: ok, locale: "fr" }).success).toBe(false);
    expect(routeRequestSchema.safeParse({ places: ok, locale: "en", optimize: true }).success).toBe(false);
  });

  it("trims place text", () => {
    const parsed = routeRequestSchema.parse({ places: [place("  Santos "), place("Campinas")], locale: "es" });
    expect(parsed.places[0].text).toBe("Santos");
  });
});

describe("distances", () => {
  it("converts metres to km with one decimal", () => {
    expect(metresToKm(95_349)).toBe(95.3);
    expect(metresToKm(95_350)).toBe(95.4);
    expect(metresToKm(0)).toBe(0);
  });

  it("totals the unrounded leg metres", () => {
    // Each leg rounds down to 0.0 km, but together they make 0.1 km.
    expect(totalKm([40, 40, 40])).toBe(0.1);
    expect(totalKm([95_349, 87_051])).toBe(182.4);
  });
});

describe("decodePolyline", () => {
  it("decodes Google's documented example", () => {
    expect(decodePolyline("_p~iF~ps|U_ulLnnqC_mqNvxq`@")).toEqual([
      { lat: 38.5, lng: -120.2 },
      { lat: 40.7, lng: -120.95 },
      { lat: 43.252, lng: -126.453 },
    ]);
  });

  it("returns no points for empty or broken input", () => {
    expect(decodePolyline("")).toEqual([]);
    expect(decodePolyline("_p~iF")).toEqual([]);
    expect(decodePolyline("\u0000\u0001")).toEqual([]);
  });
});
