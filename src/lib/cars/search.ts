/**
 * Car search over the catalogue. Pure: takes the list, returns matches.
 * Every word typed must appear in brand, model, version, year, engine or
 * transmission (accents and case ignored), so "onix 2024 lt" narrows fast.
 */
import type { Car } from "./schema";

export const SEARCH_LIMITS = { maxQueryLength: 80, maxResults: 30 } as const;

export function normalize(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9.]+/g, " ")
    .trim();
}

export function haystack(car: Pick<Car, "brand" | "model" | "version" | "year" | "engine" | "transmission">): string {
  return normalize(`${car.brand} ${car.model} ${car.version} ${car.year} ${car.engine} ${car.transmission}`);
}

export type SearchIndex = { car: Car; text: string }[];

export function buildIndex(cars: Car[]): SearchIndex {
  return cars.map((car) => ({ car, text: ` ${haystack(car)} ` }));
}

export function searchCars(index: SearchIndex, query: string, limit: number = SEARCH_LIMITS.maxResults): Car[] {
  const tokens = normalize(query.slice(0, SEARCH_LIMITS.maxQueryLength)).split(" ").filter(Boolean);
  if (tokens.length === 0) return [];
  const scored: { car: Car; score: number }[] = [];
  for (const entry of index) {
    let score = 0;
    let all = true;
    for (const token of tokens) {
      const at = entry.text.indexOf(token);
      if (at === -1) {
        all = false;
        break;
      }
      // A token that starts a word ranks above one inside a word.
      if (entry.text[at - 1] === " ") score += 2;
      else score += 1;
    }
    if (all) scored.push({ car: entry.car, score });
  }
  scored.sort(
    (a, b) =>
      b.score - a.score ||
      b.car.year - a.car.year ||
      a.car.brand.localeCompare(b.car.brand) ||
      a.car.model.localeCompare(b.car.model) ||
      a.car.version.localeCompare(b.car.version),
  );
  return scored.slice(0, limit).map((s) => s.car);
}
