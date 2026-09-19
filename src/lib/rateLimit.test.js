import { describe, it, expect, vi, afterEach } from "vitest";
import { createRateLimiter } from "./rateLimit";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("createRateLimiter", () => {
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
