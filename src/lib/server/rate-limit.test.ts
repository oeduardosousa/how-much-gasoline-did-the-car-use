import { describe, expect, it } from "vitest";
import { createRateLimiter, visitorId } from "./rate-limit";

describe("createRateLimiter", () => {
  it("allows up to the limit, then refuses with a retry time", () => {
    let now = 0;
    const check = createRateLimiter([{ limit: 2, ms: 60_000 }], () => now);
    expect(check("a")).toEqual({ ok: true });
    expect(check("a")).toEqual({ ok: true });
    expect(check("a")).toEqual({ ok: false, retryAfterSeconds: 60 });
    now = 30_000;
    expect(check("a")).toEqual({ ok: false, retryAfterSeconds: 30 });
    now = 60_000;
    expect(check("a")).toEqual({ ok: true });
  });

  it("counts visitors apart", () => {
    const check = createRateLimiter([{ limit: 1, ms: 1_000 }], () => 0);
    expect(check("a").ok).toBe(true);
    expect(check("b").ok).toBe(true);
    expect(check("a").ok).toBe(false);
  });

  it("applies every window", () => {
    let now = 0;
    const check = createRateLimiter(
      [
        { limit: 2, ms: 1_000 },
        { limit: 3, ms: 10_000 },
      ],
      () => now,
    );
    check("a");
    check("a");
    now = 1_000;
    expect(check("a").ok).toBe(true);
    now = 2_000;
    const refused = check("a");
    expect(refused.ok).toBe(false);
    expect(refused.ok === false && refused.retryAfterSeconds).toBe(8);
  });

  it("does not count refused requests", () => {
    let now = 0;
    const check = createRateLimiter([{ limit: 1, ms: 1_000 }], () => now);
    check("a");
    for (let i = 0; i < 5; i++) check("a");
    now = 1_000;
    expect(check("a").ok).toBe(true);
  });
});

describe("visitorId", () => {
  it("uses the first forwarded address and never returns the raw IP", () => {
    const id = visitorId(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }));
    expect(id).toBe(visitorId(new Headers({ "x-real-ip": "203.0.113.7" })));
    expect(id).not.toContain("203");
  });

  it("falls back to one shared bucket without an address", () => {
    expect(visitorId(new Headers())).toBe(visitorId(new Headers()));
  });
});
