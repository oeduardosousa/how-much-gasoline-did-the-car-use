import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import es from "../../messages/es.json";
import ptBR from "../../messages/pt-BR.json";
import { flapSequence } from "./flap";
import { FACTORS } from "./estimate/sources";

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
