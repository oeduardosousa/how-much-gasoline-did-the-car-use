import { describe, expect, it } from "vitest";
import { pauseUntil, SUGGESTION_PAUSE_MS } from "./suggestion-pause";

describe("pauseUntil", () => {
  it("pauses briefly when the service is unavailable", () => {
    expect(pauseUntil(503, "unavailable", 1_000)).toBe(1_000 + SUGGESTION_PAUSE_MS);
    expect(pauseUntil(503, undefined, 1_000)).toBe(1_000 + SUGGESTION_PAUSE_MS);
  });

  it("stays off without a key", () => {
    expect(pauseUntil(503, "not-configured", 1_000)).toBe(Infinity);
  });

  it("does not pause for other answers", () => {
    for (const status of [200, 400, 429, 500]) expect(pauseUntil(status, "rate-limited", 1_000)).toBe(0);
  });
});
