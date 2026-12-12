/**
 * Car catalogue schema and the plausibility rules applied to every imported
 * row. Figures come only from Inmetro PBE Veicular tables; nothing here
 * invents or fills in a value.
 */
import { z } from "zod";

export const FUEL_TYPES = ["flex", "gasoline", "ethanol"] as const;
export type FuelType = (typeof FUEL_TYPES)[number];

export const kmPerLitrePair = z.object({
  city: z.number().positive(),
  highway: z.number().positive(),
});
export type KmPerLitrePair = z.infer<typeof kmPerLitrePair>;

export const carSchema = z
  .object({
    id: z.string().min(1),
    brand: z.string().min(1),
    model: z.string().min(1),
    version: z.string(),
    /** PBE table (cycle) year the figures were published in. */
    year: z.number().int().min(2009).max(2100),
    engine: z.string(),
    transmission: z.string(),
    fuel: z.enum(FUEL_TYPES),
    /** "not-stated": tables before 2021 have no propulsion column and the name does not say hybrid. */
    propulsion: z.enum(["combustion", "hybrid", "not-stated"]),
    kmPerLitre: z.object({
      gasoline: kmPerLitrePair.nullable(),
      ethanol: kmPerLitrePair.nullable(),
    }),
    /** Plausibility flags (unusual but possible figures); empty when none. */
    flags: z.array(z.string()),
    source: z.object({
      fileId: z.string(),
      table: z.string(),
      tableDate: z.string(),
      page: z.number().int().positive(),
      url: z.string().url(),
    }),
  })
  .superRefine((car, ctx) => {
    const { gasoline, ethanol } = car.kmPerLitre;
    if ((car.fuel === "flex" || car.fuel === "gasoline") && !gasoline) {
      ctx.addIssue({ code: "custom", message: "gasoline km/L missing" });
    }
    if ((car.fuel === "flex" || car.fuel === "ethanol") && !ethanol) {
      ctx.addIssue({ code: "custom", message: "ethanol km/L missing" });
    }
  });
export type Car = z.infer<typeof carSchema>;

export const catalogueSchema = z.object({
  meta: z.object({
    source: z.string(),
    sourcePage: z.string().url(),
    license: z.string(),
    method: z.string(),
    generatedAt: z.string(),
    coverage: z.object({
      minYear: z.number().int(),
      maxYear: z.number().int(),
      years: z.array(z.number().int()),
    }),
    count: z.number().int().nonnegative(),
  }),
  cars: z.array(carSchema),
});
export type Catalogue = z.infer<typeof catalogueSchema>;

/** Hard limits: values outside these cannot be a real light-vehicle km/L figure. */
export const KM_PER_LITRE_HARD = { min: 2, max: 40 } as const;
/** Soft limits: values outside these are possible but unusual and are flagged. */
export const KM_PER_LITRE_SOFT = { min: 4, max: 25 } as const;
/** Ethanol-to-gasoline km/L ratio band for flex cars (energy content ≈ 0.70). */
export const FLEX_RATIO_SOFT = { min: 0.55, max: 0.9 } as const;

export type Issue = { level: "reject" | "flag"; rule: string; detail: string };

/** Plausibility checks. "reject" removes the row from the app's data; "flag" keeps it but reports it. */
export function checkPlausibility(car: Pick<Car, "fuel" | "propulsion" | "kmPerLitre">): Issue[] {
  const issues: Issue[] = [];
  const pairs = Object.entries(car.kmPerLitre).filter(
    (entry): entry is [string, KmPerLitrePair] => entry[1] !== null,
  );
  for (const [fuel, pair] of pairs) {
    for (const [cycle, value] of Object.entries(pair)) {
      if (!Number.isFinite(value) || value < KM_PER_LITRE_HARD.min || value > KM_PER_LITRE_HARD.max) {
        issues.push({ level: "reject", rule: "km-per-litre-impossible", detail: `${fuel} ${cycle} ${value}` });
      } else if (value < KM_PER_LITRE_SOFT.min || (value > KM_PER_LITRE_SOFT.max && car.propulsion !== "hybrid")) {
        issues.push({ level: "flag", rule: "km-per-litre-unusual", detail: `${fuel} ${cycle} ${value}` });
      }
    }
    if (car.propulsion !== "hybrid" && pair.city > pair.highway * 1.05) {
      issues.push({ level: "flag", rule: "city-above-highway", detail: `${fuel} city ${pair.city} > highway ${pair.highway}` });
    }
  }
  const { gasoline, ethanol } = car.kmPerLitre;
  if (car.fuel === "flex" && gasoline && ethanol) {
    for (const cycle of ["city", "highway"] as const) {
      const ratio = ethanol[cycle] / gasoline[cycle];
      if (ratio >= 1) {
        issues.push({ level: "reject", rule: "ethanol-not-below-gasoline", detail: `${cycle} ethanol ${ethanol[cycle]} ≥ gasoline ${gasoline[cycle]}` });
      } else if (ratio < FLEX_RATIO_SOFT.min || ratio > FLEX_RATIO_SOFT.max) {
        issues.push({ level: "flag", rule: "flex-ratio-unusual", detail: `${cycle} ratio ${ratio.toFixed(2)}` });
      }
    }
  }
  return issues;
}
