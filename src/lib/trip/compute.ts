/**
 * Glue between the form and the estimate engine. Pure and deterministic:
 * it only picks which km/L figures and prices to pass to estimate.ts.
 */
import type { KmPerLitrePair } from "../cars/schema";
import {
  compareFuels,
  estimateTrip,
  tripCost,
  type FuelComparison,
  type Range,
  type TripEstimate,
  type TripInput,
} from "../estimate/estimate";

export type Fuel = "gasoline" | "ethanol";
export const FUELS: readonly Fuel[] = ["gasoline", "ethanol"];

export type KmlByFuel = { gasoline: KmPerLitrePair | null; ethanol: KmPerLitrePair | null };
export type Prices = { gasoline: number | null; ethanol: number | null };
export type TripConditions = Omit<TripInput, "kmPerLitre">;

export type FuelLine = { fuel: Fuel; estimate: TripEstimate; cost: Range | null };

export type TripResult = {
  isEstimate: true;
  /** The fuel in the tank: the main figure on the panel. */
  main: FuelLine;
  /** One line per fuel the car has figures for. */
  lines: FuelLine[];
  /** Ethanol vs gasoline, only when the car has both figures and both prices are set. */
  comparison: FuelComparison | null;
};

export function availableFuels(kml: KmlByFuel): Fuel[] {
  return FUELS.filter((fuel) => kml[fuel] !== null);
}

export function computeTrip(trip: TripConditions, kml: KmlByFuel, fuel: Fuel, prices: Prices): TripResult {
  const fuels = availableFuels(kml);
  if (fuels.length === 0) throw new RangeError("no km/L figures for this car");
  const lines: FuelLine[] = fuels.map((f) => {
    const estimate = estimateTrip({ ...trip, kmPerLitre: kml[f]! });
    const price = prices[f];
    return { fuel: f, estimate, cost: price ? tripCost(estimate.litres, price) : null };
  });
  const main = lines.find((line) => line.fuel === fuel) ?? lines[0];
  const comparison =
    kml.gasoline && kml.ethanol && prices.gasoline && prices.ethanol
      ? compareFuels(trip, { gasoline: kml.gasoline, ethanol: kml.ethanol }, { gasoline: prices.gasoline, ethanol: prices.ethanol })
      : null;
  return { isEstimate: true, main, lines, comparison };
}

/**
 * km/L measured by the driver: fill the tank, drive, fill it again. The litres of
 * the second fill are what the distance used. Returns null without two positive
 * numbers; the caller checks the result against the accepted km/L range.
 */
export function kmlFromFillUp(km: number | null, litres: number | null): number | null {
  if (km === null || litres === null || !(km > 0) || !(litres > 0)) return null;
  return Math.round((km / litres) * 10) / 10;
}

/**
 * Parses a number typed in any of the three locales: "5,79", "5.79",
 * "1.234,5" and "1,234.5" all work. With both marks, the last one is the
 * decimal mark; a single mark is a decimal mark; a repeated one groups
 * thousands. Returns null for anything else.
 *
 * `thousands` is for whole quantities such as distance and load: the locale's
 * grouping mark before exactly three digits ("1.200 km" in Portuguese) then
 * groups thousands. Prices and km/L leave it out, so "5.799" stays a price.
 */
export function parseLocaleNumber(raw: string, thousands?: "." | ","): number | null {
  const text = raw.trim().replace(/\s|R\$/g, "");
  if (!/^\d[\d.,]*$/.test(text) || /[.,]$/.test(text) || /[.,]{2}/.test(text)) return null;
  // Grouped thousands must come in blocks of three digits.
  const isGrouped = (whole: string) => /^\d{1,3}([.,]\d{3})+$/.test(whole);
  const commas = text.split(",").length - 1;
  const dots = text.split(".").length - 1;
  let normalized: string;
  if (thousands && commas + dots === 1 && /^[1-9]\d{0,2}[.,]\d{3}$/.test(text) && text.includes(thousands)) {
    normalized = text.replace(thousands, "");
  } else if (commas > 0 && dots > 0) {
    const decimal = text.lastIndexOf(",") > text.lastIndexOf(".") ? "," : ".";
    const [whole, fraction] = [text.slice(0, text.lastIndexOf(decimal)), text.slice(text.lastIndexOf(decimal) + 1)];
    if (whole.includes(decimal) || !isGrouped(whole)) return null;
    normalized = `${whole.replace(/[.,]/g, "")}.${fraction}`;
  } else if (commas + dots === 0) {
    normalized = text;
  } else if (commas + dots === 1) {
    normalized = text.replace(",", ".");
  } else {
    if (!isGrouped(text)) return null;
    normalized = text.replace(/[.,]/g, "");
  }
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

/** The mark that groups thousands in the three interface languages. */
export function thousandsMark(locale: string): "." | "," {
  return locale === "en" ? "," : ".";
}

/** Reais in the active language. Spanish uses the Brazilian form ("R$ 1.234,56", DESIGN.md), not "BRL". */
export function formatMoney(value: number, locale: string): string {
  return new Intl.NumberFormat(locale === "es" ? "pt-BR" : locale, { style: "currency", currency: "BRL" }).format(value);
}

/**
 * A typed number rewritten for another language, so its value survives the
 * switch: "1.200" km in Portuguese is "1200" in English, not 1.2. Text that is
 * not a number stays as typed.
 */
export function relocalizeNumber(raw: string, from: string, to: string, grouped = false): string {
  const value = parseLocaleNumber(raw, grouped ? thousandsMark(from) : undefined);
  if (from === to || value === null) return raw;
  return new Intl.NumberFormat(to, { useGrouping: false, maximumFractionDigits: 6 }).format(value);
}
