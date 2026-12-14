/**
 * SAMPLE DATA. Stand-in for Gemini (trip details) until it is connected.
 * Everything here is marked `sample: true` so the UI labels it.
 */
import type { DrivingStyle, Traffic } from "../estimate/estimate";

export const SAMPLE_DELAY_MS = 1200;
export const DESCRIPTION_MAX = 600;

export type ExtractedDetails = {
  sample: true;
  cityShare: number;
  traffic: Traffic;
  airConditioning: boolean;
  extraLoadKg: number;
  drivingStyle: DrivingStyle;
};

export class SampleServiceError extends Error {
  constructor(public service: "gemini") {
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
