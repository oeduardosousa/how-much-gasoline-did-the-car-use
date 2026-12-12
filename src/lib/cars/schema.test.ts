import { describe, expect, it } from "vitest";
import { carSchema, checkPlausibility, type Car } from "./schema";

const base: Car = {
  id: "2025-chevrolet-onix-lt-1-0-m-6-flex",
  brand: "CHEVROLET",
  model: "ONIX",
  version: "LT",
  year: 2025,
  engine: "1.0 - 12 V",
  transmission: "M-6",
  fuel: "flex",
  propulsion: "combustion",
  kmPerLitre: { gasoline: { city: 13.5, highway: 17.4 }, ethanol: { city: 9.2, highway: 12.4 } },
  flags: [],
  source: {
    fileId: "pbev-2025",
    table: "Veículos leves 2025 - 17º Ciclo",
    tableDate: "2026-02-02",
    page: 2,
    url: "https://www.gov.br/inmetro/x.pdf",
  },
};

const rules = (car: Parameters<typeof checkPlausibility>[0]) => checkPlausibility(car).map((i) => `${i.level}:${i.rule}`);

describe("carSchema", () => {
  it("accepts a complete flex car", () => {
    expect(carSchema.safeParse(base).success).toBe(true);
  });

  it("rejects a flex car without ethanol figures", () => {
    const result = carSchema.safeParse({ ...base, kmPerLitre: { ...base.kmPerLitre, ethanol: null } });
    expect(result.success).toBe(false);
  });

  it("rejects a gasoline car without gasoline figures", () => {
    const result = carSchema.safeParse({ ...base, fuel: "gasoline", kmPerLitre: { gasoline: null, ethanol: null } });
    expect(result.success).toBe(false);
  });

  it("rejects years before the first PBE table", () => {
    expect(carSchema.safeParse({ ...base, year: 2008 }).success).toBe(false);
  });
});

describe("checkPlausibility", () => {
  it("passes a typical flex car", () => {
    expect(rules(base)).toEqual([]);
  });

  it("rejects impossible km/L values", () => {
    expect(rules({ ...base, kmPerLitre: { gasoline: { city: 42.6, highway: 14 }, ethanol: null }, fuel: "gasoline" })).toContain(
      "reject:km-per-litre-impossible",
    );
    expect(rules({ ...base, kmPerLitre: { gasoline: { city: 1.5, highway: 14 }, ethanol: null }, fuel: "gasoline" })).toContain(
      "reject:km-per-litre-impossible",
    );
  });

  it("rejects ethanol at or above gasoline for a flex car", () => {
    const car = { ...base, kmPerLitre: { gasoline: { city: 10, highway: 12 }, ethanol: { city: 10, highway: 8 } } };
    expect(rules(car)).toContain("reject:ethanol-not-below-gasoline");
  });

  it("flags unusual but possible values", () => {
    const car = { ...base, fuel: "gasoline" as const, kmPerLitre: { gasoline: { city: 3.3, highway: 6.8 }, ethanol: null } };
    expect(rules(car)).toEqual(["flag:km-per-litre-unusual"]);
  });

  it("flags city above highway unless the car is a known hybrid", () => {
    const pair = { city: 18.9, highway: 17 };
    const gasoline = { ...base, fuel: "gasoline" as const, kmPerLitre: { gasoline: pair, ethanol: null } };
    expect(rules({ ...gasoline, propulsion: "not-stated" })).toEqual(["flag:city-above-highway"]);
    expect(rules({ ...gasoline, propulsion: "hybrid" })).toEqual([]);
  });

  it("flags a flex ratio far from the usual band", () => {
    const car = { ...base, kmPerLitre: { gasoline: { city: 10, highway: 12 }, ethanol: { city: 5, highway: 8.4 } } };
    expect(rules(car)).toEqual(["flag:flex-ratio-unusual"]);
  });
});
