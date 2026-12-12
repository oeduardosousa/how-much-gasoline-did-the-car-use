import { describe, expect, it } from "vitest";
import { compareFuels, estimateTrip, manualKmPerLitre, tripCost, type DrivingStyle, type Traffic } from "./estimate";
import { FACTORS, SOURCES } from "./sources";

// 2026 Inmetro table, p6: VW TERA TSI 1.0-12V M-5 flex (see data/spot-check.md, R10).
const TERA = { gasoline: { city: 12.9, highway: 15.0 }, ethanol: { city: 9.0, highway: 10.3 } };
const SIMPLE = { city: 10, highway: 15 };

describe("estimateTrip", () => {
  it("uses the car's own city figure for city driving, with Inmetro's ±20% band", () => {
    const r = estimateTrip({ distanceKm: 100, kmPerLitre: SIMPLE, cityShare: 1 });
    expect(r.isEstimate).toBe(true);
    expect(r.litres.likely).toBeCloseTo(10, 10);
    expect(r.litres.low).toBeCloseTo(100 / 12, 10); // km/L × 1.2
    expect(r.litres.high).toBeCloseTo(12.5, 10); // km/L × 0.8
    expect(r.kmPerLitre.likely).toBeCloseTo(10, 10);
    expect(r.assumptions).toEqual([]);
  });

  it("splits the distance harmonically between city and highway", () => {
    const r = estimateTrip({ distanceKm: 100, kmPerLitre: SIMPLE, cityShare: 0.4 });
    expect(r.litres.likely).toBeCloseTo(40 / 10 + 60 / 15, 10);
  });

  it("defaults to 55% city, which reproduces Inmetro's combined figure", () => {
    const r = estimateTrip({ distanceKm: 100, kmPerLitre: TERA.gasoline });
    expect(r.cityShare).toBe(0.55);
    expect(r.factors).toContain("default-city-share");
    expect(r.litres.likely).toBeCloseTo(55 / 12.9 + 45 / 15, 10);
    // Published Combinado for this car: 13.7 km/L.
    expect(Math.abs(r.kmPerLitre.likely - 13.7)).toBeLessThanOrEqual(0.1);
  });

  it("lowers fuel economy by 1% per extra 100 lb (DOE)", () => {
    const base = estimateTrip({ distanceKm: 100, kmPerLitre: SIMPLE, cityShare: 1 });
    const loaded = estimateTrip({ distanceKm: 100, kmPerLitre: SIMPLE, cityShare: 1, extraLoadKg: 45.359237 });
    expect(loaded.litres.likely).toBeCloseTo(base.litres.likely / 0.99, 10);
    expect(loaded.factors).toContain("load");
  });

  it("does not adjust for air conditioning, which Inmetro already includes", () => {
    const off = estimateTrip({ distanceKm: 100, kmPerLitre: SIMPLE, airConditioning: false });
    const on = estimateTrip({ distanceKm: 100, kmPerLitre: SIMPLE, airConditioning: true });
    expect(on.litres).toEqual(off.litres);
    expect(on.factors).toContain("air-conditioning");
  });

  it("gives no bonus for calm driving or light traffic", () => {
    const base = estimateTrip({ distanceKm: 100, kmPerLitre: SIMPLE });
    const calm = estimateTrip({ distanceKm: 100, kmPerLitre: SIMPLE, drivingStyle: "calm", traffic: "light" });
    expect(calm.litres).toEqual(base.litres);
    expect(calm.factors).toContain("no-credit");
  });

  it("applies DOE's aggressive-driving ranges and marks the midpoint as an assumption", () => {
    const city = estimateTrip({ distanceKm: 100, kmPerLitre: SIMPLE, cityShare: 1, drivingStyle: "aggressive" });
    expect(city.litres.likely).toBeCloseTo(100 / (10 * 0.75), 10);
    expect(city.litres.low).toBeCloseTo(100 / (10 * 1.2 * 0.9), 10);
    expect(city.litres.high).toBeCloseTo(100 / (10 * 0.8 * 0.6), 10);
    const hwy = estimateTrip({ distanceKm: 100, kmPerLitre: SIMPLE, cityShare: 0, drivingStyle: "aggressive" });
    expect(hwy.litres.likely).toBeCloseTo(100 / (15 * 0.775), 10);
    expect(hwy.litres.low).toBeCloseTo(100 / (15 * 1.2 * 0.85), 10);
    expect(hwy.litres.high).toBeCloseTo(100 / (15 * 0.8 * 0.7), 10);
    expect(city.assumptions).toEqual(["aggressive-likely"]);
  });

  it("drives the highway share at the city figure in heavy traffic (assumption)", () => {
    const r = estimateTrip({ distanceKm: 100, kmPerLitre: SIMPLE, cityShare: 0, traffic: "heavy" });
    expect(r.litres.likely).toBeCloseTo(10, 10);
    expect(r.assumptions).toEqual(["heavy-traffic"]);
  });

  it("always orders the range low ≤ likely ≤ high and scales linearly with distance", () => {
    const styles: DrivingStyle[] = ["calm", "normal", "aggressive"];
    const traffic: Traffic[] = ["light", "normal", "heavy"];
    for (const drivingStyle of styles)
      for (const t of traffic)
        for (const cityShare of [0, 0.3, 1])
          for (const extraLoadKg of [0, 300]) {
            const a = estimateTrip({ distanceKm: 50, kmPerLitre: SIMPLE, cityShare, traffic: t, drivingStyle, extraLoadKg });
            const b = estimateTrip({ distanceKm: 100, kmPerLitre: SIMPLE, cityShare, traffic: t, drivingStyle, extraLoadKg });
            expect(a.litres.low).toBeLessThanOrEqual(a.litres.likely);
            expect(a.litres.likely).toBeLessThanOrEqual(a.litres.high);
            expect(b.litres.likely).toBeCloseTo(2 * a.litres.likely, 10);
          }
  });

  it("rejects invalid input instead of guessing", () => {
    const ok = { distanceKm: 100, kmPerLitre: SIMPLE };
    expect(() => estimateTrip({ ...ok, distanceKm: 0 })).toThrow(RangeError);
    expect(() => estimateTrip({ ...ok, distanceKm: Number.NaN })).toThrow(RangeError);
    expect(() => estimateTrip({ ...ok, distanceKm: 20_001 })).toThrow(RangeError);
    expect(() => estimateTrip({ ...ok, cityShare: 1.5 })).toThrow(RangeError);
    expect(() => estimateTrip({ ...ok, extraLoadKg: -1 })).toThrow(RangeError);
    expect(() => estimateTrip({ ...ok, kmPerLitre: { city: 50, highway: 15 } })).toThrow(RangeError);
  });
});

describe("manualKmPerLitre", () => {
  it("uses one figure for both city and highway when only one is given", () => {
    expect(manualKmPerLitre(12)).toEqual({ city: 12, highway: 12 });
    expect(manualKmPerLitre(9, 11)).toEqual({ city: 9, highway: 11 });
  });
  it("rejects impossible figures", () => {
    expect(() => manualKmPerLitre(1)).toThrow(RangeError);
    expect(() => manualKmPerLitre(10, 41)).toThrow(RangeError);
    expect(() => manualKmPerLitre(Number.NaN)).toThrow(RangeError);
  });
});

describe("tripCost", () => {
  it("multiplies each litres value by the price", () => {
    expect(tripCost({ low: 8, likely: 10, high: 12.5 }, 6)).toEqual({ low: 48, likely: 60, high: 75 });
    expect(() => tripCost({ low: 1, likely: 1, high: 1 }, 0)).toThrow(RangeError);
  });
});

describe("compareFuels", () => {
  const trip = { distanceKm: 100 };
  it("compares with the car's own km/L for each fuel, not a fixed 70% rule", () => {
    const r = compareFuels(trip, TERA, { gasoline: 6, ethanol: 4 });
    const gL = 55 / 12.9 + 45 / 15;
    const eL = 55 / 9 + 45 / 10.3;
    expect(r.gasoline.cost.likely).toBeCloseTo(6 * gL, 10);
    expect(r.ethanol.cost.likely).toBeCloseTo(4 * eL, 10);
    expect(r.cheaper).toBe("ethanol");
    expect(r.saving).toBeCloseTo(6 * gL - 4 * eL, 10);
    expect(r.breakEvenEthanolPrice).toBeCloseTo((6 * gL) / eL, 10);
  });
  it("picks gasoline when ethanol is above the break-even price, and equal at it", () => {
    const { breakEvenEthanolPrice } = compareFuels(trip, TERA, { gasoline: 6, ethanol: 4 });
    expect(compareFuels(trip, TERA, { gasoline: 6, ethanol: breakEvenEthanolPrice + 0.05 }).cheaper).toBe("gasoline");
    const eq = compareFuels(trip, TERA, { gasoline: 6, ethanol: breakEvenEthanolPrice });
    expect(eq.cheaper).toBe("equal");
    expect(eq.saving).toBe(0);
  });
});

describe("sources", () => {
  it("every cited or derived factor names a known source; assumptions name none and carry an approval date", () => {
    for (const f of Object.values(FACTORS)) {
      if (f.status === "assumption") {
        expect(f.sources).toEqual([]);
        expect(f.approvedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
      else {
        expect(f.sources.length).toBeGreaterThan(0);
        for (const s of f.sources) expect(SOURCES[s]).toBeDefined();
      }
    }
  });
});
