import { describe, expect, it } from "vitest";
import { compareFuels, estimateTrip, tripCost } from "../estimate/estimate";
import { availableFuels, computeTrip, kmlFromFillUp, parseLocaleNumber, formatMoney, thousandsMark, relocalizeNumber } from "./compute";

const flex = { gasoline: { city: 14, highway: 15.1 }, ethanol: { city: 9.8, highway: 10.6 } };
const trip = { distanceKm: 100 };

describe("parseLocaleNumber", () => {
  it.each([
    ["5,79", 5.79],
    ["5.79", 5.79],
    ["R$ 5,79", 5.79],
    ["1.234,5", 1234.5],
    ["1,234.5", 1234.5],
    ["1.234.567", 1234567],
    ["120", 120],
  ])("reads %s as %d", (raw, value) => {
    expect(parseLocaleNumber(raw)).toBe(value);
  });

  it.each(["", "abc", "5,", "-3", "1,2,3.4.5", "5..2"])("rejects %s", (raw) => {
    expect(parseLocaleNumber(raw)).toBeNull();
  });
});

describe("computeTrip", () => {
  it("lists only fuels the car has figures for", () => {
    expect(availableFuels(flex)).toEqual(["gasoline", "ethanol"]);
    expect(availableFuels({ gasoline: flex.gasoline, ethanol: null })).toEqual(["gasoline"]);
  });

  it("uses estimateTrip for each fuel, unchanged", () => {
    const result = computeTrip(trip, flex, "ethanol", { gasoline: null, ethanol: null });
    expect(result.isEstimate).toBe(true);
    expect(result.main.fuel).toBe("ethanol");
    expect(result.main.estimate).toEqual(estimateTrip({ ...trip, kmPerLitre: flex.ethanol }));
    expect(result.lines.map((l) => l.fuel)).toEqual(["gasoline", "ethanol"]);
  });

  it("adds cost only for fuels with a price", () => {
    const result = computeTrip(trip, flex, "gasoline", { gasoline: 6, ethanol: null });
    const g = result.lines.find((l) => l.fuel === "gasoline")!;
    expect(g.cost).toEqual(tripCost(g.estimate.litres, 6));
    expect(result.lines.find((l) => l.fuel === "ethanol")!.cost).toBeNull();
    expect(result.comparison).toBeNull();
  });

  it("compares fuels when both figures and both prices exist", () => {
    const prices = { gasoline: 6, ethanol: 4 };
    const result = computeTrip(trip, flex, "gasoline", prices);
    expect(result.comparison).toEqual(compareFuels(trip, flex, prices));
  });

  it("falls back to the car's fuel when the chosen one has no figures", () => {
    const result = computeTrip(trip, { gasoline: flex.gasoline, ethanol: null }, "ethanol", { gasoline: null, ethanol: null });
    expect(result.main.fuel).toBe("gasoline");
  });

  it("refuses a car with no figures instead of guessing", () => {
    expect(() => computeTrip(trip, { gasoline: null, ethanol: null }, "gasoline", { gasoline: null, ethanol: null })).toThrow(RangeError);
  });

  it("matches a hand calculation: 100 km, 55% city, 14 / 15.1 km/L", () => {
    const likely = 55 / 14 + 45 / 15.1;
    const result = computeTrip(trip, flex, "gasoline", { gasoline: 5, ethanol: null });
    expect(result.main.estimate.litres.likely).toBeCloseTo(likely, 10);
    expect(result.main.cost!.likely).toBeCloseTo(likely * 5, 10);
  });
});

describe("kmlFromFillUp", () => {
  it("divides the distance by the second fill, to one decimal", () => {
    expect(kmlFromFillUp(420, 35)).toBe(12);
    expect(kmlFromFillUp(400, 31.5)).toBe(12.7);
  });

  it.each([
    [null, 30],
    [300, null],
    [0, 30],
    [300, 0],
    [-10, 30],
  ])("gives nothing for %s km and %s L", (km, litres) => {
    expect(kmlFromFillUp(km, litres)).toBeNull();
  });
});

describe("thousands marks and money", () => {
  it.each([
    ["1.200", ".", 1200],
    ["1,200", ",", 1200],
    ["12.500", ".", 12500],
    ["1.200", ",", 1.2],
    ["1,200", ".", 1.2],
    ["0.125", ".", 0.125],
    ["103.7", ".", 103.7],
    ["1.234,5", ".", 1234.5],
  ] as const)("reads %s with thousands %s as %s", (raw, mark, value) => {
    expect(parseLocaleNumber(raw, mark)).toBe(value);
  });

  it("keeps a three-decimal price as a decimal without the mark", () => {
    expect(parseLocaleNumber("5.799")).toBe(5.799);
  });

  it("uses the locale's grouping mark", () => {
    expect([thousandsMark("en"), thousandsMark("pt-BR"), thousandsMark("es")]).toEqual([",", ".", "."]);
  });

  it("writes reais as R$ in every language", () => {
    const plain = (s: string) => s.replace(/\s/g, " ");
    expect(plain(formatMoney(1234.5, "es"))).toBe("R$ 1.234,50");
    expect(plain(formatMoney(1234.5, "pt-BR"))).toBe("R$ 1.234,50");
    expect(formatMoney(1234.5, "en")).toBe("R$1,234.50");
  });
});

describe("relocalizeNumber", () => {
  it.each([
    ["1.200", "pt-BR", "en", true, "1200"],
    ["1,200", "en", "es", true, "1200"],
    ["6,19", "pt-BR", "en", false, "6.19"],
    ["5.799", "en", "pt-BR", false, "5,799"],
    ["1234,5", "es", "en", true, "1234.5"],
    ["abc", "pt-BR", "en", false, "abc"],
    ["", "pt-BR", "en", false, ""],
  ] as const)("rewrites %s from %s to %s", (raw, from, to, grouped, expected) => {
    expect(relocalizeNumber(raw, from, to, grouped)).toBe(expected);
  });
});
