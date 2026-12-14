/**
 * Trip history, kept only in this browser's localStorage. Raw numbers are
 * stored and formatted on display, so switching language reformats them.
 */
import { z } from "zod";

export const HISTORY_KEY = "fuel-estimator:history:v1";
export const HISTORY_MAX = 50;

export const historyEntrySchema = z.object({
  id: z.string(),
  savedAt: z.string(),
  car: z.string(),
  route: z.string(),
  distanceKm: z.number(),
  sampleDistance: z.boolean(),
  fuel: z.enum(["gasoline", "ethanol"]),
  litres: z.object({ low: z.number(), likely: z.number(), high: z.number() }),
  cost: z.number().nullable(),
});
export type HistoryEntry = z.infer<typeof historyEntrySchema>;

/** Reads and validates; anything unreadable is dropped rather than shown. */
export function parseHistory(raw: string | null): HistoryEntry[] {
  if (!raw) return [];
  try {
    const parsed = z.array(historyEntrySchema).safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
}

export function addEntry(list: HistoryEntry[], entry: HistoryEntry): HistoryEntry[] {
  return [entry, ...list].slice(0, HISTORY_MAX);
}

export function removeEntry(list: HistoryEntry[], id: string): HistoryEntry[] {
  return list.filter((entry) => entry.id !== id);
}
