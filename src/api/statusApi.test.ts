import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchStatus } from "./statusApi";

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
