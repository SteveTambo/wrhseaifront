import { describe, it, expect, vi, afterEach } from "vitest";
import { createRateLimiter } from "./rateLimit";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("createRateLimiter", () => {
  it("reclaims an expired capacity slot before the next scheduled sweep", () => {
    const now = vi.spyOn(Date, "now").mockReturnValue(0);
    const limiter = createRateLimiter({ windowMs: 1500, max: 1, maxKeys: 2 });
    expect(limiter("first").allowed).toBe(true);
    now.mockReturnValue(1000);
    expect(limiter("second").allowed).toBe(true);
    now.mockReturnValue(1200);
    expect(limiter("third").allowed).toBe(false);
    now.mockReturnValue(1500);
    expect(limiter("third").allowed).toBe(true);
    expect(limiter("second").allowed).toBe(false);
  });
  it("allows a new key after the prior bucket expires even when the map is full", () => {
    const nowSpy = vi.spyOn(Date, "now");
    const limiter = createRateLimiter({ windowMs: 100, max: 1, maxKeys: 1 });

    nowSpy.mockReturnValue(0);
    expect(limiter("old-ip")).toMatchObject({ allowed: true, remaining: 0 });
    expect(limiter("old-ip")).toMatchObject({ allowed: false, remaining: 0 });

    nowSpy.mockReturnValue(200);
    const result = limiter("new-ip");

    expect(result).toMatchObject({ allowed: true, remaining: 0 });
  });
});
