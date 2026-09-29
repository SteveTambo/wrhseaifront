// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import axios from "axios";
import { attachIdempotentRetry } from "./httpRetry";

describe("httpRetry", () => {
  let client;
  let adapter;

  beforeEach(() => {
    vi.useFakeTimers();
    client = axios.create();
    adapter = vi.fn();
    client.defaults.adapter = adapter;
    attachIdempotentRetry(client, { retries: 2, retryDelayMs: 400 });
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
  });

  const mockErrorResponse = (status) => (config) => {
    const error = new Error(`Request failed with status code ${status}`);
    error.response = { status };
    error.isAxiosError = true;
    error.config = config || {};
    return Promise.reject(error);
  };

  const mockNetworkError = () => (config) => {
    const error = new Error("Network Error");
    error.isAxiosError = true;
    error.config = config || {};
    return Promise.reject(error);
  };

  const mockSuccessResponse =
    (data = {}) =>
    (config) => {
      return Promise.resolve({
        data,
        status: 200,
        headers: {},
        config: config || {},
      });
    };

  it("retries a GET request on 5xx error and eventually succeeds", async () => {
    adapter
      .mockImplementationOnce(mockErrorResponse(500))
      .mockImplementationOnce(mockErrorResponse(502))
      .mockImplementationOnce(mockSuccessResponse({ ok: true }));

    const promise = client.get("/test");

    await vi.advanceTimersByTimeAsync(400); // 1st retry
    await vi.advanceTimersByTimeAsync(800); // 2nd retry

    const response = await promise;
    expect(response.data).toEqual({ ok: true });
    expect(adapter).toHaveBeenCalledTimes(3);
  });

  it("retries a GET request on network error (no response object)", async () => {
    adapter
      .mockImplementationOnce(mockNetworkError())
      .mockImplementationOnce(mockSuccessResponse({ ok: true }));

    const promise = client.get("/test");

    await vi.advanceTimersByTimeAsync(400);

    const response = await promise;
    expect(response.data).toEqual({ ok: true });
    expect(adapter).toHaveBeenCalledTimes(2);
  });

  it("fails after reaching the maximum number of retries", async () => {
    adapter.mockImplementation(mockErrorResponse(503));

    let caught;
    const promise = client.get("/test").catch((e) => {
      caught = e;
    });

    await vi.advanceTimersByTimeAsync(400); // 1st retry
    await vi.advanceTimersByTimeAsync(800); // 2nd retry

    await promise;

    expect(caught).toBeDefined();
    expect(caught.message).toMatch(/status code 503/);
    expect(adapter).toHaveBeenCalledTimes(3);
  });

  it("does not retry 4xx errors", async () => {
    adapter.mockImplementation(mockErrorResponse(404));

    let caught;
    const promise = client.get("/test").catch((e) => {
      caught = e;
    });

    await promise;

    expect(caught).toBeDefined();
    expect(caught.message).toMatch(/status code 404/);
    expect(adapter).toHaveBeenCalledTimes(1);
  });

  it("does not retry non-GET requests (e.g. POST)", async () => {
    adapter.mockImplementation(mockErrorResponse(500));

    let caught;
    const promise = client.post("/test", { data: 1 }).catch((e) => {
      caught = e;
    });

    await promise;

    expect(caught).toBeDefined();
    expect(caught.message).toMatch(/status code 500/);
    expect(adapter).toHaveBeenCalledTimes(1);
  });

  it("uses linear backoff for retry delays", async () => {
    adapter.mockImplementation(mockErrorResponse(502));

    let caught;
    const promise = client.get("/test").catch((e) => {
      caught = e;
    });

    // 1st attempt fails synchronously. Wait for the macro-task queue to flush
    // so the retry timeout is actually scheduled.
    await vi.advanceTimersByTimeAsync(1);
    expect(adapter).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(399); // reaches 400ms
    expect(adapter).toHaveBeenCalledTimes(2);

    await vi.advanceTimersByTimeAsync(799); // reaches 1199ms total (799ms into the 800ms wait)
    expect(adapter).toHaveBeenCalledTimes(2); // Still 2

    await vi.advanceTimersByTimeAsync(1); // reaches 1200ms total
    expect(adapter).toHaveBeenCalledTimes(3); // 2nd retry triggers

    await promise;
    expect(caught).toBeDefined();
  });
});
