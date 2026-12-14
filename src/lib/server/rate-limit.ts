/**
 * Per-visitor rate limit, in memory. Best effort: each server instance keeps
 * its own counts and they reset on a cold start. Google's quotas are the hard
 * stop; this keeps one visitor from using up the shared daily allowance.
 */
import "server-only";
import { createHash } from "node:crypto";

export type Window = { limit: number; ms: number };
export type RateResult = { ok: true } | { ok: false; retryAfterSeconds: number };

const MAX_TRACKED = 5_000;

export function createRateLimiter(windows: Window[], now: () => number = Date.now) {
  const hits = new Map<string, number[]>();
  const longest = Math.max(...windows.map((w) => w.ms));

  return function check(visitor: string): RateResult {
    const t = now();
    const recent = (hits.get(visitor) ?? []).filter((at) => t - at < longest);
    for (const w of windows) {
      const inWindow = recent.filter((at) => t - at < w.ms);
      if (inWindow.length >= w.limit) {
        hits.set(visitor, recent);
        return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((inWindow[0] + w.ms - t) / 1000)) };
      }
    }
    recent.push(t);
    // Re-insert so Map order is least recently seen first, then trim the oldest.
    hits.delete(visitor);
    hits.set(visitor, recent);
    while (hits.size > MAX_TRACKED) hits.delete(hits.keys().next().value!);
    return { ok: true };
  };
}

/**
 * A visitor id from the client IP the platform reports. Hashed so raw IPs are
 * never held in memory; never logged.
 */
export function visitorId(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || headers.get("x-real-ip")?.trim() || "unknown";
  return createHash("sha256").update(ip).digest("base64url").slice(0, 22);
}
