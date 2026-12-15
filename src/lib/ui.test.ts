import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import es from "../../messages/es.json";
import ptBR from "../../messages/pt-BR.json";
import { FACTORS } from "./estimate/sources";

function keys(obj: object, prefix = ""): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

function values(obj: object): string[] {
  return Object.values(obj).flatMap((v) => (v && typeof v === "object" ? values(v) : [String(v)]));
}

describe("translations", () => {
  const base = keys(en).sort();
  it.each([
    ["pt-BR", ptBR],
    ["es", es],
  ])("%s has exactly the English keys", (_, messages) => {
    expect(keys(messages).sort()).toEqual(base);
  });

  it("uses no em dashes in interface text", () => {
    for (const messages of [en, ptBR, es]) {
      for (const text of values(messages)) expect(text).not.toContain("\u2014");
    }
  });

  it("every estimate factor has a translated statement", () => {
    for (const messages of [en, ptBR, es]) {
      for (const id of Object.keys(FACTORS)) {
        expect((messages.factors as Record<string, string>)[id]).toBeTruthy();
      }
    }
  });
});
