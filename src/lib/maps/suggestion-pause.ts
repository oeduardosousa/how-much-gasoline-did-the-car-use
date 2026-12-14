/**
 * When the place fields may ask for suggestions again after the server said it
 * has none. A timeout or a used-up limit passes, so the pause is short; a
 * missing key does not, so it lasts until the page is reloaded.
 */
export const SUGGESTION_PAUSE_MS = 30_000;

export function pauseUntil(status: number, error: unknown, now: number): number {
  if (status !== 503) return 0;
  return error === "not-configured" ? Infinity : now + SUGGESTION_PAUSE_MS;
}
