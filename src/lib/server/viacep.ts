/**
 * ViaCEP (viacep.com.br), server side: the neighbourhood of a Brazilian
 * postcode. Free, no key. Only the eight digits of the postcode are sent.
 * The geocoder has no neighbourhoods for Brazilian addresses and can name a
 * city district as if it were the city, so this fills the gap.
 */
import "server-only";
import { z } from "zod";

export const VIACEP_BASE = "https://viacep.com.br";
/** Suggestions wait for this, so it is short: without an answer they show the city only. */
export const VIACEP_TIMEOUT_MS = 2_000;

/** An unknown postcode answers { erro: "true" }, which fails this shape. */
const addressSchema = z.object({ bairro: z.string(), localidade: z.string() });
export type CepAddress = z.infer<typeof addressSchema>;

const cache = new Map<string, CepAddress | null>();
const CACHE_MAX = 2_000;

export function clearCepCache() {
  cache.clear();
}

/** The postcode's address, null when there is none, undefined when the service did not answer. */
export async function lookupCep(postcode: string, fetchImpl: typeof fetch = fetch): Promise<CepAddress | null | undefined> {
  const cep = postcode.replace(/\D/g, "");
  if (cep.length !== 8) return null;
  const hit = cache.get(cep);
  if (hit !== undefined) return hit;

  let body: unknown;
  try {
    const response = await fetchImpl(`${VIACEP_BASE}/ws/${cep}/json/`, { signal: AbortSignal.timeout(VIACEP_TIMEOUT_MS), cache: "no-store" });
    if (!response.ok) return undefined;
    body = await response.json();
  } catch {
    return undefined;
  }
  const parsed = addressSchema.safeParse(body);
  const value = parsed.success ? parsed.data : null;
  cache.set(cep, value);
  while (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value!);
  return value;
}
