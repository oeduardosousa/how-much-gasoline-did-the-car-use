/**
 * Trip-detail extraction: the shapes shared by the browser, /api/extract and
 * the Gemini call, and the deterministic rules applied to the model's answer.
 *
 * The model only labels what the text says. It returns enums, booleans and
 * numbers the user stated, never litres, prices, distances or free text.
 * Everything it does not know is null, and this file turns nulls and
 * contradictions into questions for the user. The only values it fills that
 * the text did not state are the owner-approved assumptions below, which are
 * reported so the UI can label them.
 */
import { z } from "zod";
import { LIMITS } from "../estimate/estimate";

export const DESCRIPTION_MAX = 600;
export const MAX_PASSENGERS = 8;

/** Assumptions (approved 2026-12-14), registered in ../estimate/sources.ts. */
export const MOSTLY_CITY_SHARE = { highway: 0.2, city: 0.8 } as const;
export const ADULT_KG = 75;
export const ASSUMPTIONS = ["mostly-highway", "mostly-city", "adult-weight"] as const;
export type ExtractAssumption = (typeof ASSUMPTIONS)[number];

export const FIELDS = ["cityShare", "traffic", "airConditioning", "extraLoadKg"] as const;
export type ExtractField = (typeof FIELDS)[number];

/** Drops control characters (keeps line breaks and tabs) and normalises Unicode. */
export function cleanDescription(raw: string): string {
  return raw
    .normalize("NFC")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩]/g, "")
    .trim();
}

export const extractRequestSchema = z
  .object({
    description: z.string().max(DESCRIPTION_MAX * 2).transform(cleanDescription).pipe(z.string().min(1).max(DESCRIPTION_MAX)),
    locale: z.enum(["pt-BR", "es", "en"]),
  })
  .strict();
export type ExtractRequest = z.infer<typeof extractRequestSchema>;

/** What the model must answer. `.strict()`: any extra key (litres, price, …) fails validation. */
export const modelOutputSchema = z
  .object({
    isTripDescription: z.boolean(),
    cityPercent: z.number().int().min(0).max(100).nullable(),
    traffic: z.enum(["light", "normal", "heavy"]).nullable(),
    airConditioning: z.boolean().nullable(),
    extraLoadKg: z.number().min(0).max(LIMITS.maxExtraLoadKg).nullable(),
    passengersBesidesDriver: z.number().int().min(0).max(MAX_PASSENGERS).nullable(),
    mostlyOn: z.enum(["city", "highway"]).nullable(),
    adultsBesidesDriver: z.number().int().min(0).max(MAX_PASSENGERS).nullable(),
    contradictions: z.array(z.enum(FIELDS)).max(FIELDS.length),
  })
  .strict();
export type ModelOutput = z.infer<typeof modelOutputSchema>;

const nullable = (schema: Record<string, unknown>) => ({ anyOf: [schema, { type: "null" }] });

/** The same contract as JSON Schema, for Gemini's structured output (`responseJsonSchema`). */
export const MODEL_JSON_SCHEMA = {
  type: "object",
  properties: {
    isTripDescription: { type: "boolean", description: "false when the text is not about a car trip" },
    cityPercent: nullable({ type: "integer", minimum: 0, maximum: 100, description: "share of the distance driven in the city, only if stated" }),
    traffic: nullable({ type: "string", enum: ["light", "normal", "heavy"] }),
    airConditioning: nullable({ type: "boolean" }),
    extraLoadKg: nullable({ type: "number", minimum: 0, maximum: LIMITS.maxExtraLoadKg, description: "only a weight stated in kg" }),
    passengersBesidesDriver: nullable({ type: "integer", minimum: 0, maximum: MAX_PASSENGERS }),
    mostlyOn: nullable({ type: "string", enum: ["city", "highway"], description: "only for wording like mostly city or mostly highway, without a figure" }),
    adultsBesidesDriver: nullable({ type: "integer", minimum: 0, maximum: MAX_PASSENGERS }),
    contradictions: { type: "array", items: { type: "string", enum: [...FIELDS] }, maxItems: FIELDS.length },
  },
  required: [
    "isTripDescription",
    "cityPercent",
    "traffic",
    "airConditioning",
    "extraLoadKg",
    "passengersBesidesDriver",
    "mostlyOn",
    "adultsBesidesDriver",
    "contradictions",
  ],
  additionalProperties: false,
  propertyOrdering: [
    "isTripDescription",
    "cityPercent",
    "traffic",
    "airConditioning",
    "extraLoadKg",
    "passengersBesidesDriver",
    "mostlyOn",
    "adultsBesidesDriver",
    "contradictions",
  ],
} as const;

export const extractResultSchema = z.object({
  status: z.enum(["ok", "not-trip"]),
  fields: z.object({
    cityShare: z.number().min(0).max(1).nullable(),
    traffic: z.enum(["light", "normal", "heavy"]).nullable(),
    airConditioning: z.boolean().nullable(),
    extraLoadKg: z.number().min(0).max(LIMITS.maxExtraLoadKg).nullable(),
  }),
  passengers: z.number().int().min(0).max(MAX_PASSENGERS).nullable(),
  /** Values above that come from an assumption, not from a figure in the text. */
  assumed: z.array(z.enum(ASSUMPTIONS)),
  /** Not in the text: the user sets these. */
  missing: z.array(z.enum(FIELDS)),
  /** Stated two ways: cleared, and the user picks. */
  contradictions: z.array(z.enum(FIELDS)),
  /** Passengers mentioned but no weight: the app asks rather than assume kg per person. */
  askLoad: z.boolean(),
});
export type ExtractResult = z.infer<typeof extractResultSchema>;

export type ExtractErrorCode = "invalid" | "rate-limited" | "not-configured" | "unavailable";

const EMPTY_FIELDS: ExtractResult["fields"] = {
  cityShare: null,
  traffic: null,
  airConditioning: null,
  extraLoadKg: null,
};

/** Deterministic: turns the validated model answer into what the form applies and asks. */
export function toExtractResult(output: ModelOutput): ExtractResult {
  if (!output.isTripDescription) {
    return { status: "not-trip", fields: EMPTY_FIELDS, passengers: null, assumed: [], missing: [...FIELDS], contradictions: [], askLoad: false };
  }
  const contradictions = FIELDS.filter((f) => output.contradictions.includes(f));
  const fields: ExtractResult["fields"] = {
    cityShare: output.cityPercent === null ? null : output.cityPercent / 100,
    traffic: output.traffic,
    airConditioning: output.airConditioning,
    extraLoadKg: output.extraLoadKg,
  };
  const assumed: ExtractAssumption[] = [];
  if (fields.cityShare === null && output.mostlyOn !== null && !contradictions.includes("cityShare")) {
    fields.cityShare = MOSTLY_CITY_SHARE[output.mostlyOn];
    assumed.push(`mostly-${output.mostlyOn}`);
  }
  const adults = output.adultsBesidesDriver ?? 0;
  if (fields.extraLoadKg === null && adults > 0 && !contradictions.includes("extraLoadKg")) {
    fields.extraLoadKg = Math.min(adults * ADULT_KG, LIMITS.maxExtraLoadKg);
    assumed.push("adult-weight");
  }
  for (const f of contradictions) fields[f] = null;
  const missing = FIELDS.filter((f) => fields[f] === null && !contradictions.includes(f));
  const passengers = output.passengersBesidesDriver;
  return {
    status: "ok",
    fields,
    passengers,
    assumed,
    missing,
    contradictions,
    askLoad: fields.extraLoadKg === null && passengers !== null && passengers > 0,
  };
}
