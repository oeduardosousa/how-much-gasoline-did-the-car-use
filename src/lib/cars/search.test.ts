import { describe, expect, it } from "vitest";
import data from "../../data/cars.json";
import type { Catalogue } from "./schema";
import { buildIndex, normalize, searchCars, SEARCH_LIMITS } from "./search";

const catalogue = data as Catalogue;
const index = buildIndex(catalogue.cars);

describe("normalize", () => {
  it("drops accents, case and punctuation", () => {
    expect(normalize("  Citroën C3 Aircross—1.6  ")).toBe("citroen c3 aircross 1.6");
  });
});

describe("searchCars", () => {
  it("returns nothing for an empty query", () => {
    expect(searchCars(index, "   ")).toEqual([]);
  });

  it("requires every word to match", () => {
    const results = searchCars(index, "mobi 2026");
    expect(results.length).toBeGreaterThan(0);
    for (const car of results) {
      expect(car.model).toContain("MOBI");
      expect(car.year).toBe(2026);
    }
  });

  it("finds the same cars with accents or different case", () => {
    const a = searchCars(index, "FIAT mobi").map((c) => c.id);
    const b = searchCars(index, "fíat MOBI").map((c) => c.id);
    expect(a).toEqual(b);
  });

  it("caps the number of results", () => {
    expect(searchCars(index, "a").length).toBeLessThanOrEqual(SEARCH_LIMITS.maxResults);
  });

  it("ranks newer years first among equal matches", () => {
    const years = searchCars(index, "mobi").map((c) => c.year);
    expect(years).toEqual([...years].sort((x, y) => y - x));
  });

  it("returns no match for nonsense", () => {
    expect(searchCars(index, "zzqx nonexistent")).toEqual([]);
  });
});
