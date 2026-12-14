import { describe, expect, it, vi } from "vitest";
import en from "../../messages/en.json";
import es from "../../messages/es.json";
import ptBR from "../../messages/pt-BR.json";
import { flapSequence } from "./flap";
import { FACTORS } from "./estimate/sources";
import { DESCRIPTION_MAX, SAMPLE_LEG_KM, sampleExtract, sampleRoute, SampleServiceError } from "./sample/sample";

function keys(obj: object, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe("translations", () => {
  const base = keys(en).sort();
  it.each([
    ["pt-BR", ptBR],
    ["es", es],
  ])("%s has exactly the English keys", (_, messages) => {
    expect(keys(messages).sort()).toEqual(base);
  });

  it("every estimate factor has a translated statement", () => {
    for (const messages of [en, ptBR, es]) {
      for (const id of Object.keys(FACTORS)) {
        expect((messages.factors as Record<string, string>)[id]).toBeTruthy();
      }
    }
  });
});

describe("flapSequence", () => {
  it("lands on the target after at most 5 intermediate digits", () => {
    expect(flapSequence("3", "5")).toEqual(["4", "5"]);
    expect(flapSequence("1", "9")).toEqual(["4", "5", "6", "7", "8", "9"]);
    expect(flapSequence("8", "1")).toEqual(["9", "0", "1"]);
  });
  it("flips separators and unchanged cells at most once", () => {
    expect(flapSequence(",", ".")).toEqual(["."]);
    expect(flapSequence(undefined, "4")).toEqual(["4"]);
    expect(flapSequence("4", "4")).toEqual(["4"]);
  });
});

describe("sample services", () => {
  it("marks every extraction and route as sample data", async () => {
    vi.useFakeTimers();
    const details = sampleExtract("some trip");
    const route = sampleRoute(["A", "B", "C"]);
    await vi.runAllTimersAsync();
    expect((await details).sample).toBe(true);
    const r = await route;
    expect(r.sample).toBe(true);
    expect(r.legs).toHaveLength(2);
    expect(r.totalKm).toBe(2 * SAMPLE_LEG_KM);
    vi.useRealTimers();
  });

  it("rejects empty or too-long descriptions before any call", async () => {
    await expect(sampleExtract("  ")).rejects.toThrow(RangeError);
    await expect(sampleExtract("x".repeat(DESCRIPTION_MAX + 1))).rejects.toThrow(RangeError);
  });

  it("can simulate a service failure for the error state", async () => {
    vi.useFakeTimers();
    const failing = sampleRoute(["A", "B"], { fail: true });
    const check = expect(failing).rejects.toBeInstanceOf(SampleServiceError);
    await vi.runAllTimersAsync();
    await check;
    vi.useRealTimers();
  });
});
