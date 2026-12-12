/**
 * Turns parsed PBE rows into catalogue cars: fuel classification, number
 * parsing and the reasons a row is left out. Pure functions, unit-tested.
 */
import type { FuelType, KmPerLitrePair } from "../../src/lib/cars/schema";
import type { RawRow } from "./pbe-parse";

export type Classified =
  | { kind: "car"; fuel: FuelType; propulsion: "combustion" | "hybrid" | "not-stated" }
  | { kind: "excluded"; reason: "electric" | "plug-in-hybrid" | "diesel" | "unknown-fuel" | "conflicting-row"; detail: string };

/** Parses "9,3" or "9.3"; anything else is null (never guessed). */
export function parseKmPerLitre(value: string | null): number | null {
  if (value === null) return null;
  const match = value.trim().match(/^(\d{1,2})[.,](\d)$/);
  return match ? Number(`${match[1]}.${match[2]}`) : null;
}

export function pair(city: string | null, highway: string | null): KmPerLitrePair | null {
  const c = parseKmPerLitre(city);
  const h = parseKmPerLitre(highway);
  return c !== null && h !== null ? { city: c, highway: h } : null;
}

/** The fuel code is the first token of the Combustível cell (legend text can follow it). */
export function fuelCode(cell: string): string {
  const token = cell.trim().split(/\s+/)[0] ?? "";
  return token.toUpperCase() === "FLEX" ? "F" : token.toUpperCase();
}

export function classify(row: Pick<RawRow, "fuelCode" | "propulsion" | "model" | "version" | "kml">): Classified {
  const code = fuelCode(row.fuelCode);
  const propulsion = row.propulsion.toLowerCase();
  const names = `${row.model} ${row.version}`.toLowerCase();
  const stated = new Set(
    propulsion
      .split(/\s+/)
      .filter(Boolean)
      .map((p) => p.normalize("NFD").replace(/[\u0300-\u036f]/g, "")),
  );
  if (stated.size > 1 && !/plug-in/.test(propulsion)) {
    return { kind: "excluded", reason: "conflicting-row", detail: `propulsion cell "${row.propulsion}"` };
  }
  if (/plug-in/.test(propulsion)) return { kind: "excluded", reason: "plug-in-hybrid", detail: row.propulsion };
  if (/el[ée]tric/.test(propulsion) && !/h[ií]brid/.test(propulsion)) {
    return { kind: "excluded", reason: "electric", detail: row.propulsion };
  }
  const hybrid = /h[ií]brid/.test(propulsion) || /\bh[iy]brid/.test(names);
  const kind = hybrid ? "hybrid" : /combust/.test(propulsion) ? "combustion" : "not-stated";
  const hasEthanol = row.kml.ethanolCity !== null || row.kml.ethanolHighway !== null;
  const hasGasoline = row.kml.gasolineCity !== null || row.kml.gasolineHighway !== null;
  switch (code) {
    case "F":
      return { kind: "car", fuel: "flex", propulsion: kind };
    case "G":
      return { kind: "car", fuel: "gasoline", propulsion: kind };
    case "A":
    case "EHR":
      return { kind: "car", fuel: "ethanol", propulsion: kind };
    case "D":
      return { kind: "excluded", reason: "diesel", detail: code };
    case "E":
      // "E" meant Etanol in 2012 and Elétrico from the 2020s: decide by the figures printed.
      if (hasEthanol && !hasGasoline) return { kind: "car", fuel: "ethanol", propulsion: kind };
      return { kind: "excluded", reason: "electric", detail: "fuel code E without ethanol figures" };
    default:
      return { kind: "excluded", reason: "unknown-fuel", detail: `fuel code "${row.fuelCode}"` };
  }
}

const BRAND_ALIASES: Record<string, string> = {
  VW: "VOLKSWAGEN",
  "V W": "VOLKSWAGEN",
  GM: "CHEVROLET",
  "GM - CHEVROLET": "CHEVROLET",
  "MERCEDES BENZ": "MERCEDES-BENZ",
  MERCEDES: "MERCEDES-BENZ",
  "LAND ROVER": "LAND ROVER",
  CITROEN: "CITROËN",
};

export function normalizeBrand(brand: string): string {
  const upper = brand.replace(/\s+/g, " ").trim().toUpperCase();
  return BRAND_ALIASES[upper] ?? upper;
}

/** Strips footnote markers such as a trailing "*" from names. */
export function cleanName(value: string): string {
  return value.replace(/\s*\*+\s*$/, "").replace(/\s+/g, " ").trim();
}

export function slug(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
