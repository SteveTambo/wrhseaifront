import { describe, it, expect, vi } from "vitest";
import { fetchShared } from "./sharedFetch";

describe("fetchShared", () => {
  it("shares one request between callers that overlap", async () => {
    let release = () => {};
    const gate = new Promise((resolve) => {
      release = () => resolve(undefined);
    });
    const request = vi.fn(async () => {
      await gate;
      return { id: 1 };
    });

    const first = fetchShared("7", "account", request);
    const second = fetchShared("7", "account", request);
    release();

    expect(await first).toEqual({ id: 1 });
    expect(await second).toEqual({ id: 1 });
    expect(request).toHaveBeenCalledTimes(1);
  });

  it("reads fresh data once the first request has settled", async () => {
    const request = vi
      .fn()
      .mockResolvedValueOnce({ n: 1 })
      .mockResolvedValueOnce({ n: 2 });

    expect(await fetchShared("7", "store", request)).toEqual({ n: 1 });
    expect(await fetchShared("7", "store", request)).toEqual({ n: 2 });
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("never hands one account's pending answer to another", async () => {
    let release = () => {};
    const gate = new Promise((resolve) => {
      release = () => resolve(undefined);
    });
    const forA = vi.fn(async () => (await gate, "a"));
    const forB = vi.fn(async () => (await gate, "b"));

    const a = fetchShared("1", "store", forA);
    const b = fetchShared("2", "store", forB);
    release();

    expect(await a).toBe("a");
    expect(await b).toBe("b");
  });

  it("passes a failure to every caller without caching it", async () => {
    const request = vi
      .fn()
      .mockRejectedValueOnce(new Error("down"))
      .mockResolvedValueOnce("up");

    await expect(fetchShared("7", "key", request)).rejects.toThrow("down");
    expect(await fetchShared("7", "key", request)).toBe("up");
  });
});
