import { describe, expect, it } from "vitest";
import { decodePolyline, MAX_STOPS, metresToKm, routeRequestSchema, totalKm, cityShareFromSteps } from "./route";

const place = (text: string) => ({ text });

describe("routeRequestSchema", () => {
  it("accepts origin, destination and up to 10 stops", () => {
    const places = Array.from({ length: MAX_STOPS + 2 }, (_, i) => place(`Cidade ${i}`));
    expect(routeRequestSchema.safeParse({ places, locale: "pt-BR" }).success).toBe(true);
  });

  it("refuses 11 stops (the product limit)", () => {
    const places = Array.from({ length: MAX_STOPS + 3 }, (_, i) => place(`Cidade ${i}`));
    expect(routeRequestSchema.safeParse({ places, locale: "pt-BR" }).success).toBe(false);
  });

  it("refuses fewer than two places, blank or long text, impossible coordinates, unknown locales and extra keys", () => {
    const ok = [place("São Paulo"), place("Campinas")];
    expect(routeRequestSchema.safeParse({ places: [place("São Paulo")], locale: "en" }).success).toBe(false);
    expect(routeRequestSchema.safeParse({ places: [place("  "), place("Campinas")], locale: "en" }).success).toBe(false);
    expect(routeRequestSchema.safeParse({ places: [place("x".repeat(121)), place("Campinas")], locale: "en" }).success).toBe(false);
    expect(
      routeRequestSchema.safeParse({ places: [{ text: "A", at: { lat: -23, lng: 200 } }, place("B")], locale: "en" }).success,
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

describe("cityShareFromSteps", () => {
  const at = (kmh: number, distance: number) => ({ distance, duration: distance / (kmh / 3.6) });

  it("counts only long runs above 60 km/h as highway", () => {
    expect(cityShareFromSteps([at(30, 4_000), at(60, 2_000), at(100, 8_000), at(80, 6_000)])).toBeCloseTo(0.3);
    // Fast urban avenues: each run is under 10 km.
    expect(cityShareFromSteps([at(75, 8_000), at(40, 1_000), at(75, 9_000)])).toBe(1);
    expect(cityShareFromSteps([at(62, 10_000)])).toBe(0);
  });

  it("skips stretches without a distance or a duration, and says null when none is left", () => {
    expect(cityShareFromSteps([{ distance: 0, duration: 0 }, at(40, 500)])).toBe(1);
    expect(cityShareFromSteps([{ distance: 100, duration: 0 }])).toBeNull();
    expect(cityShareFromSteps([])).toBeNull();
  });
});
