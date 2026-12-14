import { describe, expect, it } from "vitest";
import { panelScreenTop, softOffset, softSticky, type SoftStickyInput } from "./soft-sticky";

const base: SoftStickyInput = { naturalTop: 400, limitBottom: 3400, height: 460, viewport: 900, margin: 24, zone: 120 };

describe("softSticky", () => {
  it("centres the panel on screen", () => {
    expect(softSticky(base)?.top).toBe(220);
  });

  it("keeps the margin when the panel nearly fills the screen", () => {
    expect(softSticky({ ...base, height: 840 })?.top).toBe(30);
    expect(softSticky({ ...base, height: 852 })?.top).toBe(24);
  });

  it("does not stick a panel taller than the screen allows", () => {
    expect(softSticky({ ...base, height: 880 })).toBeNull();
  });

  it("places both eases around the native start and stop points", () => {
    const geo = softSticky(base)!;
    // Sticks at 400 - 220 = 180, releases at 3400 - 220 - 460 = 2720.
    expect(geo.enter).toEqual([60, 300]);
    expect(geo.leave).toEqual([2600, 2840]);
  });

  it("shortens the ease when the panel starts close to its resting spot", () => {
    const geo = softSticky({ ...base, naturalTop: 260 })!;
    expect(geo.zone).toBe(40);
    expect(geo.enter).toEqual([0, 80]);
  });
});

describe("panel motion", () => {
  const geo = softSticky(base)!;
  const at = (y: number) => panelScreenTop(base, geo, y);
  const speed = (y: number) => at(y + 0.5) - at(y - 0.5);

  it("adds nothing outside the eases", () => {
    expect(softOffset(geo, 0)).toBe(0);
    expect(softOffset(geo, 1500)).toBe(0);
    expect(softOffset(geo, 3000)).toBe(0);
  });

  it("moves with the page, then rests in the middle, then leaves with the page", () => {
    expect(at(0)).toBe(400);
    expect(at(1500)).toBe(220);
    expect(at(3000)).toBe(3400 - 460 - 3000);
  });

  it("never jumps", () => {
    for (let y = 1; y < 3200; y++) {
      expect(Math.abs(at(y) - at(y - 1))).toBeLessThanOrEqual(1.0001);
    }
  });

  it("slows to a stop and speeds up again gradually", () => {
    expect(speed(geo.enter[0] + 1)).toBeCloseTo(-1, 1);
    expect(speed((geo.enter[0] + geo.enter[1]) / 2)).toBeCloseTo(-0.5, 1);
    expect(speed(geo.enter[1] - 1)).toBeCloseTo(0, 1);
    expect(speed(geo.leave[0] + 1)).toBeCloseTo(0, 1);
    expect(speed((geo.leave[0] + geo.leave[1]) / 2)).toBeCloseTo(-0.5, 1);
    expect(speed(geo.leave[1] - 1)).toBeCloseTo(-1, 1);
  });
});
