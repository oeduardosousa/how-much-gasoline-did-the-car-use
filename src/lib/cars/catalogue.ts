import "server-only";
import data from "@/data/cars.json";
import { buildIndex, searchCars, SEARCH_LIMITS } from "./search";
import type { Car, Catalogue } from "./schema";

/** The catalogue is validated by its own tests at import time; here it is only read. */
const catalogue = data as Catalogue;
const index = buildIndex(catalogue.cars);
const byId = new Map(catalogue.cars.map((car) => [car.id, car]));

export const coverage = catalogue.meta.coverage;
export const catalogueMeta = catalogue.meta;

export function findCars(query: string): Car[] {
  return searchCars(index, query, SEARCH_LIMITS.maxResults);
}

export function getCar(id: string): Car | undefined {
  return byId.get(id);
}
