import { describe, it, expect, beforeEach, vi } from "vitest";

// The module keeps an in-flight promise and reads localStorage at module
// scope, so each test gets a clean module instance — same idiom as
// ProductForm's tests (see vite.config.js's hookTimeout comment).
async function freshDetectCountry() {
  vi.resetModules();
  return (await import("./detectCountry")).detectCountry;
}

describe("detectCountry", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
    delete window.__WRHSE_EARLY_COUNTRY_PROMISE__;
  });

  it("returns the cached country without hitting the network", async () => {
    localStorage.setItem(
      "wrhse_country",
      JSON.stringify({ country: "ug", at: Date.now() }),
    );
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const detectCountry = await freshDetectCountry();
    await expect(detectCountry()).resolves.toBe("ug");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("reads a fresh cached country synchronously, and nothing once it has expired", async () => {
    vi.resetModules();
    const { cachedCountry } = await import("./detectCountry");
    expect(cachedCountry()).toBeUndefined();
    localStorage.setItem(
      "wrhse_country",
      JSON.stringify({ country: "ug", at: Date.now() }),
    );
    expect(cachedCountry()).toBe("ug");
    localStorage.setItem(
      "wrhse_country",
      JSON.stringify({ country: "ug", at: Date.now() - 25 * 3600 * 1000 }),
    );
    expect(cachedCountry()).toBeUndefined();
  });

  it("re-fetches once the 24h cache has expired", async () => {
    const dayAgo = Date.now() - 25 * 60 * 60 * 1000;
    localStorage.setItem(
      "wrhse_country",
      JSON.stringify({ country: "ug", at: dayAgo }),
    );
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ country_code: "TZ" }),
      }),
    );

    const detectCountry = await freshDetectCountry();
    await expect(detectCountry()).resolves.toBe("tz");
  });

  it("falls back to Kenya, uncached, when the lookup fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));

    const detectCountry = await freshDetectCountry();
    await expect(detectCountry()).resolves.toBe("ke");
    // A transient failure shouldn't pin the fallback for 24h — see the
    // module's own comment on why this isn't cached.
    expect(localStorage.getItem("wrhse_country")).toBeNull();
  });

  it("falls back to Kenya when the API responds but not with 2xx", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 503 }),
    );

    const detectCountry = await freshDetectCountry();
    await expect(detectCountry()).resolves.toBe("ke");
  });

  it("shares one in-flight request across concurrent callers", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ country_code: "KE" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const detectCountry = await freshDetectCountry();
    const [a, b] = await Promise.all([detectCountry(), detectCountry()]);
    expect(a).toBe("ke");
    expect(b).toBe("ke");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("reuses the early country lookup and caches a successful result", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    window.__WRHSE_EARLY_COUNTRY_PROMISE__ = Promise.resolve({
      country: "rw",
      cacheable: true,
    });

    const detectCountry = await freshDetectCountry();
    await expect(detectCountry()).resolves.toBe("rw");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(
      JSON.parse(localStorage.getItem("wrhse_country") || "null"),
    ).toMatchObject({
      country: "rw",
    });
  });
});
