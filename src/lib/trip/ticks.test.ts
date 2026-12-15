import { describe, expect, it } from "vitest";
import { haversineKm, litreTicks, pointAlong, tickStep } from "./ticks";

describe("tickStep", () => {
  it("picks the largest round step that leaves three marks", () => {
    expect(tickStep(34.4)).toBe(10);
    expect(tickStep(49.4)).toBe(10);
    expect(tickStep(8)).toBe(2);
    expect(tickStep(250)).toBe(50);
  });
  it("needs marks strictly below the total", () => {
    // 30 L with 10 L steps gives only 10 and 20.
    expect(tickStep(30)).toBe(5);
  });
  it("uses single litres for short trips and nothing at one litre or less", () => {
    expect(tickStep(2.5)).toBe(1);
    expect(tickStep(1)).toBeNull();
    expect(tickStep(0.4)).toBeNull();
    expect(tickStep(Number.NaN)).toBeNull();
  });
});

describe("litreTicks", () => {
  it("places each mark at its share of the likely litres", () => {
    const ticks = litreTicks(40);
    expect(ticks.map((t) => t.litres)).toEqual([10, 20, 30]);
    expect(ticks.map((t) => t.at)).toEqual([0.25, 0.5, 0.75]);
  });
  it("stays between two and nine marks", () => {
    for (let l = 3.5; l < 3000; l *= 1.07) {
      const n = litreTicks(l).length;
      expect(n).toBeGreaterThanOrEqual(2);
      expect(n).toBeLessThanOrEqual(9);
    }
  });
});

describe("pointAlong", () => {
  const path = [
    { lat: 0, lng: 0 },
    { lat: 0, lng: 1 },
    { lat: 0, lng: 3 },
  ];
  it("measures by distance, not by vertex count", () => {
    const mid = pointAlong(path, 0.5)!;
    expect(mid.at.lat).toBeCloseTo(0);
    expect(mid.at.lng).toBeCloseTo(1.5);
    expect(mid.from).toEqual(path[1]);
  });
  it("clamps to the ends", () => {
    expect(pointAlong(path, -1)!.at).toEqual(path[0]);
    expect(pointAlong(path, 2)!.at.lng).toBeCloseTo(3);
  });
  it("handles empty and single-point paths", () => {
    expect(pointAlong([], 0.5)).toBeNull();
    expect(pointAlong([path[0]], 0.5)!.at).toEqual(path[0]);
  });
});

describe("haversineKm", () => {
  it("matches a known distance", () => {
    // São Paulo (Sé) to Rio de Janeiro (Centro): about 357 km in a straight line.
    const km = haversineKm({ lat: -23.5505, lng: -46.6333 }, { lat: -22.9068, lng: -43.1729 });
    expect(km).toBeGreaterThan(350);
    expect(km).toBeLessThan(365);
  });
});
