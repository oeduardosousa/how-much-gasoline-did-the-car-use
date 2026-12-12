import { describe, expect, it } from "vitest";
import { classify, cleanName, fuelCode, normalizeBrand, pair, parseKmPerLitre, slug } from "./pbe-normalize";

const row = (over: Partial<Parameters<typeof classify>[0]> = {}): Parameters<typeof classify>[0] => ({
  fuelCode: "F",
  propulsion: "",
  model: "ONIX",
  version: "LT",
  kml: { ethanolCity: "9,2", ethanolHighway: "12,4", gasolineCity: "13,5", gasolineHighway: "17,4" },
  ...over,
});

describe("parseKmPerLitre", () => {
  it("reads comma and dot decimals", () => {
    expect(parseKmPerLitre("9,3")).toBe(9.3);
    expect(parseKmPerLitre("12.4")).toBe(12.4);
  });
  it("never guesses: placeholders and odd formats are null", () => {
    for (const value of [null, "\\", "-", "ND", "1,51", "123", "( 6,1 )", ""]) expect(parseKmPerLitre(value)).toBeNull();
  });
  it("builds a pair only when both values exist", () => {
    expect(pair("9,3", "10,4")).toEqual({ city: 9.3, highway: 10.4 });
    expect(pair("9,3", null)).toBeNull();
  });
});

describe("fuelCode", () => {
  it("takes the first token and maps Flex to F", () => {
    expect(fuelCode("F 3 GNV (km/m )")).toBe("F");
    expect(fuelCode("Flex")).toBe("F");
    expect(fuelCode("g")).toBe("G");
  });
});

describe("classify", () => {
  it("keeps flex, gasoline and ethanol cars", () => {
    expect(classify(row())).toEqual({ kind: "car", fuel: "flex", propulsion: "not-stated" });
    expect(classify(row({ fuelCode: "G", propulsion: "Combustão" }))).toEqual({ kind: "car", fuel: "gasoline", propulsion: "combustion" });
    expect(classify(row({ fuelCode: "EHR" }))).toMatchObject({ kind: "car", fuel: "ethanol" });
    expect(classify(row({ fuelCode: "A" }))).toMatchObject({ kind: "car", fuel: "ethanol" });
  });
  it("reads hybrid from the propulsion cell or the name", () => {
    expect(classify(row({ fuelCode: "G", propulsion: "Híbrido" }))).toMatchObject({ propulsion: "hybrid" });
    expect(classify(row({ fuelCode: "G", version: "Hybrid" }))).toMatchObject({ propulsion: "hybrid" });
  });
  it("excludes diesel, electric and plug-in hybrids", () => {
    expect(classify(row({ fuelCode: "D" }))).toMatchObject({ kind: "excluded", reason: "diesel" });
    expect(classify(row({ fuelCode: "E", propulsion: "Elétrico Elétrico" }))).toMatchObject({ reason: "electric" });
    expect(classify(row({ fuelCode: "G", propulsion: "Plug-in" }))).toMatchObject({ reason: "plug-in-hybrid" });
  });
  it("treats code E as ethanol only when ethanol figures alone are printed", () => {
    const ethanolOnly = { ethanolCity: "8,1", ethanolHighway: "8,9", gasolineCity: null, gasolineHighway: null };
    expect(classify(row({ fuelCode: "E", kml: ethanolOnly }))).toMatchObject({ kind: "car", fuel: "ethanol" });
    expect(classify(row({ fuelCode: "E" }))).toMatchObject({ kind: "excluded", reason: "electric" });
  });
  it("rejects rows whose propulsion cell mixes two values", () => {
    expect(classify(row({ fuelCode: "G", propulsion: "ELÉTRICO Híbrido" }))).toMatchObject({ reason: "conflicting-row" });
  });
  it("rejects unknown fuel codes instead of guessing", () => {
    expect(classify(row({ fuelCode: "" }))).toMatchObject({ kind: "excluded", reason: "unknown-fuel" });
  });
});

describe("names", () => {
  it("normalizes brand aliases", () => {
    expect(normalizeBrand("VW")).toBe("VOLKSWAGEN");
    expect(normalizeBrand("V W")).toBe("VOLKSWAGEN");
    expect(normalizeBrand("Mercedes-Benz")).toBe("MERCEDES-BENZ");
    expect(normalizeBrand("  honda ")).toBe("HONDA");
  });
  it("strips footnote markers and builds slugs", () => {
    expect(cleanName("City *")).toBe("City");
    expect(slug("1.0T - 12V Câmbio")).toBe("1-0t-12v-cambio");
  });
});
