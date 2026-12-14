/**
 * SAMPLE DATA. Stand-ins for Gemini (trip details) and Google Maps (route
 * distances) until step 5 connects them. Everything here is marked
 * `sample: true` so the UI labels it, and none of it is a real figure:
 * leg distances are a fixed round 100 km on purpose so nobody mistakes
 * them for a measured route.
 */
import type { DrivingStyle, Traffic } from "../estimate/estimate";

export const SAMPLE_DELAY_MS = 1200;
export const SAMPLE_LEG_KM = 100;
export const DESCRIPTION_MAX = 600;

export type ExtractedDetails = {
  sample: true;
  cityShare: number;
  traffic: Traffic;
  airConditioning: boolean;
  extraLoadKg: number;
  drivingStyle: DrivingStyle;
};

export type RouteLeg = { from: string; to: string; distanceKm: number };
export type SampleRoute = { sample: true; legs: RouteLeg[]; totalKm: number };

export class SampleServiceError extends Error {
  constructor(public service: "gemini" | "maps") {
    super(`${service} unavailable (sample error)`);
  }
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new DOMException("aborted", "AbortError"));
    });
  });
}

/** SAMPLE: returns the same fixed details whatever the text says. */
export async function sampleExtract(
  description: string,
  options: { fail?: boolean; signal?: AbortSignal } = {},
): Promise<ExtractedDetails> {
  if (description.trim().length === 0 || description.length > DESCRIPTION_MAX) {
    throw new RangeError("description length");
  }
  await wait(SAMPLE_DELAY_MS, options.signal);
  if (options.fail) throw new SampleServiceError("gemini");
  return { sample: true, cityShare: 0.4, traffic: "normal", airConditioning: true, extraLoadKg: 150, drivingStyle: "normal" };
}

/** SAMPLE: one 100 km leg between each pair of consecutive places. */
export async function sampleRoute(
  places: string[],
  options: { fail?: boolean; signal?: AbortSignal } = {},
): Promise<SampleRoute> {
  await wait(SAMPLE_DELAY_MS, options.signal);
  if (options.fail) throw new SampleServiceError("maps");
  const legs = places.slice(1).map((to, i) => ({ from: places[i], to, distanceKm: SAMPLE_LEG_KM }));
  return { sample: true, legs, totalKm: legs.length * SAMPLE_LEG_KM };
}
