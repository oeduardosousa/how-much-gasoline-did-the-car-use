/**
 * Fuel-use estimate. Pure, deterministic functions: no I/O, no randomness.
 * Every number used comes from ./sources.ts, where each one is marked as
 * cited, derived or an assumption. Results are estimates and say so.
 */
import { KM_PER_LITRE_HARD, type KmPerLitrePair } from "../cars/schema";
import type { FactorId } from "./sources";

export type Traffic = "light" | "normal" | "heavy";
export type DrivingStyle = "calm" | "normal" | "aggressive";

export type TripInput = {
  distanceKm: number;
  /** The car's km/L for the fuel used: Inmetro figures or the user's own. */
  kmPerLitre: KmPerLitrePair;
  /** Share of the distance driven in the city, 0–1. Omit when unknown. */
  cityShare?: number;
  traffic?: Traffic;
  airConditioning?: boolean;
  /** Extra load above the driver, in kg (passengers, luggage). */
  extraLoadKg?: number;
  drivingStyle?: DrivingStyle;
};

export type Range = { low: number; likely: number; high: number };

export type TripEstimate = {
  isEstimate: true;
  litres: Range;
  /** Effective km/L for the whole trip; low is the worst case. */
  kmPerLitre: Range;
  cityShare: number;
  /** Every factor that shaped this result, cited or not. */
  factors: FactorId[];
  /** The subset of factors that are assumptions, to label in the UI. */
  assumptions: FactorId[];
};

/** Inmetro: 90% of drivers within ±20% of the published km/L. */
export const RANGE_BAND = 0.2;
/** 55% city / 45% highway, matches the 2026 Inmetro "Combinado" column. */
export const DEFAULT_CITY_SHARE = 0.55;
/** DOE: about 1% lower fuel economy per extra 100 lb. */
export const LOAD_LOSS_PER_KG = 0.01 / 45.359237;
/** DOE/AFDC: aggressive driving lowers fuel economy by these fractions. */
export const AGGRESSIVE = {
  city: { min: 0.1, max: 0.4 },
  highway: { min: 0.15, max: 0.3 },
} as const;
/** Assumption (pending approval): likely value at the midpoint of the cited ranges. */
export const AGGRESSIVE_LIKELY = {
  city: (AGGRESSIVE.city.min + AGGRESSIVE.city.max) / 2,
  highway: (AGGRESSIVE.highway.min + AGGRESSIVE.highway.max) / 2,
} as const;

export const LIMITS = { maxDistanceKm: 20_000, maxExtraLoadKg: 1_000 } as const;

function assertFinite(name: string, value: number, min: number, max: number): void {
  if (!Number.isFinite(value) || value < min || value > max) {
    throw new RangeError(`${name} must be a number from ${min} to ${max}`);
  }
}

export function assertKmPerLitre(pair: KmPerLitrePair): void {
  assertFinite("city km/L", pair.city, KM_PER_LITRE_HARD.min, KM_PER_LITRE_HARD.max);
  assertFinite("highway km/L", pair.highway, KM_PER_LITRE_HARD.min, KM_PER_LITRE_HARD.max);
}

/**
 * The user's own km/L, for cars with no Inmetro data. One value is used for
 * both city and highway. Nothing is guessed: invalid input throws.
 */
export function manualKmPerLitre(city: number, highway: number = city): KmPerLitrePair {
  const pair = { city, highway };
  assertKmPerLitre(pair);
  return pair;
}

type Scenario = { band: number; cityLoss: number; highwayLoss: number };

/** Litres for a trip under one scenario. Harmonic: distance ÷ km/L per segment. */
function litresFor(
  distanceKm: number,
  cityShare: number,
  kml: KmPerLitrePair,
  loadFactor: number,
  s: Scenario,
): number {
  const city = kml.city * loadFactor * (1 - s.cityLoss) * s.band;
  const highway = kml.highway * loadFactor * (1 - s.highwayLoss) * s.band;
  return (distanceKm * cityShare) / city + (distanceKm * (1 - cityShare)) / highway;
}

export function estimateTrip(input: TripInput): TripEstimate {
  const {
    distanceKm,
    traffic = "normal",
    airConditioning = false,
    extraLoadKg = 0,
    drivingStyle = "normal",
  } = input;
  assertFinite("distanceKm", distanceKm, Number.MIN_VALUE, LIMITS.maxDistanceKm);
  assertKmPerLitre(input.kmPerLitre);
  assertFinite("extraLoadKg", extraLoadKg, 0, LIMITS.maxExtraLoadKg);
  if (input.cityShare !== undefined) assertFinite("cityShare", input.cityShare, 0, 1);

  const factors = new Set<FactorId>(["range-band"]);
  const cityShare = input.cityShare ?? DEFAULT_CITY_SHARE;
  if (input.cityShare === undefined) factors.add("default-city-share");

  let kml = input.kmPerLitre;
  if (traffic === "heavy") {
    kml = { city: kml.city, highway: kml.city };
    factors.add("heavy-traffic");
  }
  if (airConditioning) factors.add("air-conditioning");
  if (traffic === "light" || drivingStyle === "calm") factors.add("no-credit");

  const loadFactor = 1 - LOAD_LOSS_PER_KG * extraLoadKg;
  if (extraLoadKg > 0) factors.add("load");

  const aggressive = drivingStyle === "aggressive";
  if (aggressive) {
    factors.add("aggressive-range");
    factors.add("aggressive-likely");
  }
  const best: Scenario = {
    band: 1 + RANGE_BAND,
    cityLoss: aggressive ? AGGRESSIVE.city.min : 0,
    highwayLoss: aggressive ? AGGRESSIVE.highway.min : 0,
  };
  const likely: Scenario = {
    band: 1,
    cityLoss: aggressive ? AGGRESSIVE_LIKELY.city : 0,
    highwayLoss: aggressive ? AGGRESSIVE_LIKELY.highway : 0,
  };
  const worst: Scenario = {
    band: 1 - RANGE_BAND,
    cityLoss: aggressive ? AGGRESSIVE.city.max : 0,
    highwayLoss: aggressive ? AGGRESSIVE.highway.max : 0,
  };

  const litres: Range = {
    low: litresFor(distanceKm, cityShare, kml, loadFactor, best),
    likely: litresFor(distanceKm, cityShare, kml, loadFactor, likely),
    high: litresFor(distanceKm, cityShare, kml, loadFactor, worst),
  };
  const list = [...factors];
  return {
    isEstimate: true,
    litres,
    kmPerLitre: {
      low: distanceKm / litres.high,
      likely: distanceKm / litres.likely,
      high: distanceKm / litres.low,
    },
    cityShare,
    factors: list,
    assumptions: list.filter((f) => f === "aggressive-likely" || f === "heavy-traffic"),
  };
}

/** Cost of a litres range at one price per litre (same currency as the price). */
export function tripCost(litres: Range, pricePerLitre: number): Range {
  assertFinite("pricePerLitre", pricePerLitre, Number.MIN_VALUE, 1_000);
  return {
    low: litres.low * pricePerLitre,
    likely: litres.likely * pricePerLitre,
    high: litres.high * pricePerLitre,
  };
}

export type FuelComparison = {
  isEstimate: true;
  gasoline: { estimate: TripEstimate; cost: Range };
  ethanol: { estimate: TripEstimate; cost: Range };
  /** Cheaper fuel for the likely value; "equal" when within one cent. */
  cheaper: "gasoline" | "ethanol" | "equal";
  /** Likely saving with the cheaper fuel (0 when equal). */
  saving: number;
  /** Ethanol price at which both fuels cost the same for this car and trip. */
  breakEvenEthanolPrice: number;
};

/**
 * Ethanol vs gasoline for a flex car, using the car's own km/L for each
 * fuel (not a fixed 70% rule). The same trip conditions apply to both.
 */
export function compareFuels(
  trip: Omit<TripInput, "kmPerLitre">,
  kmPerLitre: { gasoline: KmPerLitrePair; ethanol: KmPerLitrePair },
  prices: { gasoline: number; ethanol: number },
): FuelComparison {
  const g = estimateTrip({ ...trip, kmPerLitre: kmPerLitre.gasoline });
  const e = estimateTrip({ ...trip, kmPerLitre: kmPerLitre.ethanol });
  const gCost = tripCost(g.litres, prices.gasoline);
  const eCost = tripCost(e.litres, prices.ethanol);
  const diff = gCost.likely - eCost.likely;
  const cheaper = Math.abs(diff) < 0.01 ? "equal" : diff > 0 ? "ethanol" : "gasoline";
  return {
    isEstimate: true,
    gasoline: { estimate: g, cost: gCost },
    ethanol: { estimate: e, cost: eCost },
    cheaper,
    saving: cheaper === "equal" ? 0 : Math.abs(diff),
    breakEvenEthanolPrice: (prices.gasoline * g.litres.likely) / e.litres.likely,
  };
}
