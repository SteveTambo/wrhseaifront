import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchPriceTrends, fetchStatus } from "./statusApi";

const fetchMock = vi.fn();

afterEach(() => {
  vi.unstubAllGlobals();
  fetchMock.mockReset();
});

const body = {
  generatedAt: "2026-10-20T12:00:00Z",
  wrhse: {
    state: "degraded",
    incidents: [
      {
        code: "SERVICE_RESTARTED",
        severity: "degraded",
        message: "restarted",
        since: "2026-10-20T11:00:00Z",
        lastSeen: "2026-10-20T11:30:00Z",
        count: 2,
        resolvedAt: null,
        stack: "secret",
      },
    ],
  },
  ivana: { state: "unknown", incidents: [] },
};

const priceTrends = {
  generatedAt: "2026-11-29T12:00:00Z",
  currency: "USDC",
  areas: [
    {
      id: 2,
      slug: "fashion",
      name: "Fashion",
      productCount: 18,
      points: [
        {
          date: "2026-11-28",
          averagePrice: 42.5,
          productCount: 18,
          averageQuantity: 25.75,
          quantityCount: 16,
        },
      ],
    },
  ],
};

function respond(json: unknown, ok = true) {
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockResolvedValue({
    ok,
    status: ok ? 200 : 500,
    json: async () => json,
  });
}

describe("fetchStatus", () => {
  it("validates the response and keeps only the displayed incident fields", async () => {
    respond(body);
    const result = await fetchStatus();
    expect(result.ivana.state).toBe("unknown");
    expect(result.wrhse.incidents[0]).toEqual({
      code: "SERVICE_RESTARTED",
      severity: "degraded",
      message: "restarted",
      since: "2026-10-20T11:00:00Z",
      count: 2,
      resolvedAt: null,
    });
  });

  it("sends no credentials", async () => {
    respond(body);
    await fetchStatus();
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ credentials: "omit" });
  });

  it("rejects an error status, an unknown state and a non-catalogue code", async () => {
    respond(body, false);
    await expect(fetchStatus()).rejects.toThrow();
    respond({ ...body, wrhse: { state: "unknown", incidents: [] } });
    await expect(fetchStatus()).rejects.toThrow();
    respond({
      ...body,
      wrhse: {
        state: "degraded",
        incidents: [{ ...body.wrhse.incidents[0], code: "has space.dots" }],
      },
    });
    await expect(fetchStatus()).rejects.toThrow();
  });

  it("aborts the request after the timeout", async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      "fetch",
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener("abort", () =>
            reject(new Error("aborted")),
          );
        }),
    );
    const pending = fetchStatus();
    const assertion = expect(pending).rejects.toThrow("aborted");
    await vi.advanceTimersByTimeAsync(8000);
    await assertion;
    vi.useRealTimers();
  });
});

describe("fetchPriceTrends", () => {
  it("requests a public time range without credentials and validates the data", async () => {
    respond(priceTrends);
    const result = await fetchPriceTrends({ days: 90 });
    expect(result.areas[0].points[0].averagePrice).toBe(42.5);
    expect(result.areas[0].points[0].averageQuantity).toBe(25.75);
    expect(String(fetchMock.mock.calls[0][0])).toMatch(
      /price-trends\?days=90$/,
    );
    expect(fetchMock.mock.calls[0][1]).toMatchObject({
      credentials: "omit",
    });
  });

  it("rejects malformed area snapshots", async () => {
    respond({
      ...priceTrends,
      areas: [
        {
          ...priceTrends.areas[0],
          points: [
            {
              date: "not-a-day",
              averagePrice: -1,
              productCount: 0,
              averageQuantity: null,
              quantityCount: 0,
            },
          ],
        },
      ],
    });
    await expect(fetchPriceTrends()).rejects.toThrow();
  });

  it("accepts legacy price snapshots without quantity history", async () => {
    respond({
      ...priceTrends,
      areas: [
        {
          ...priceTrends.areas[0],
          points: [
            {
              ...priceTrends.areas[0].points[0],
              averageQuantity: null,
              quantityCount: 0,
            },
          ],
        },
      ],
    });
    const result = await fetchPriceTrends();
    expect(result.areas[0].points[0].averageQuantity).toBeNull();
  });
});
