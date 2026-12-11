import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import React from "react";
import axios, {
  AxiosError,
  type AxiosAdapter,
  type AxiosInstance,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";
import { act, render } from "@testing-library/react";
import { attachIdempotentRetry } from "./httpRetry";
import { useServerWaking } from "./serverWaking";

let client: AxiosInstance;
let adapter: ReturnType<typeof vi.fn<AxiosAdapter>>;

beforeEach(() => {
  vi.useFakeTimers();
  client = axios.create();
  adapter = vi.fn<AxiosAdapter>();
  client.defaults.adapter = adapter;
  attachIdempotentRetry(client, { retries: 2, retryDelayMs: 400 });
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});

const mockErrorResponse =
  (status: number): AxiosAdapter =>
  (config) => {
    const response: AxiosResponse = {
      data: {},
      status,
      statusText: "",
      headers: {},
      config,
      request: {},
    };
    return Promise.reject(
      new AxiosError(
        `Request failed with status code ${status}`,
        AxiosError.ERR_BAD_RESPONSE,
        config,
        undefined,
        response,
      ),
    );
  };

const mockNetworkError = (): AxiosAdapter => (config) => {
  return Promise.reject(
    new AxiosError("Network Error", AxiosError.ERR_NETWORK, config),
  );
};

const mockSuccessResponse =
  (data: unknown = {}): AxiosAdapter =>
  (config) => {
    const response: AxiosResponse = {
      data,
      status: 200,
      statusText: "OK",
      headers: {},
      config,
      request: {},
    };
    return Promise.resolve(response);
  };

describe("retry behavior", () => {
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

  it("does not retry, or call it a waking server, when the browser is offline", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    adapter.mockImplementation(mockNetworkError());

    let caught: unknown;
    await client.get("/test").catch((e: unknown) => {
      caught = e;
    });

    expect(caught).toBeDefined();
    expect(adapter).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it("fails after reaching the maximum number of retries", async () => {
    adapter.mockImplementation(mockErrorResponse(500));

    let caught: unknown;
    const promise = client.get("/test").catch((e: unknown) => {
      caught = e;
    });

    await vi.advanceTimersByTimeAsync(400); // 1st retry
    await vi.advanceTimersByTimeAsync(800); // 2nd retry

    await promise;

    expect(caught).toBeDefined();
    expect((caught as Error).message).toMatch(/status code 500/);
    expect(adapter).toHaveBeenCalledTimes(3);
  });

  it("does not retry 4xx errors", async () => {
    adapter.mockImplementation(mockErrorResponse(404));

    let caught: unknown;
    const promise = client.get("/test").catch((e: unknown) => {
      caught = e;
    });

    await promise;

    expect(caught).toBeDefined();
    expect((caught as Error).message).toMatch(/status code 404/);
    expect(adapter).toHaveBeenCalledTimes(1);
  });

  it("does not retry non-GET requests (e.g. POST)", async () => {
    adapter.mockImplementation(mockErrorResponse(500));

    let caught: unknown;
    const promise = client.post("/test", { data: 1 }).catch((e: unknown) => {
      caught = e;
    });

    await promise;

    expect(caught).toBeDefined();
    expect((caught as Error).message).toMatch(/status code 500/);
    expect(adapter).toHaveBeenCalledTimes(1);
  });

  it("retries an explicitly idempotent POST", async () => {
    adapter
      .mockImplementationOnce(mockErrorResponse(502))
      .mockImplementationOnce(mockSuccessResponse({ ok: true }));

    const promise = client.post("/test", { data: 1 }, { idempotent: true });

    await vi.advanceTimersByTimeAsync(400);

    const response = await promise;
    expect(response.data).toEqual({ ok: true });
    expect(adapter).toHaveBeenCalledTimes(2);
  });

  it("uses linear backoff for retry delays", async () => {
    adapter.mockImplementation(mockErrorResponse(500));

    let caught: unknown;
    const promise = client.get("/test").catch((e: unknown) => {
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

describe("sleeping server", () => {
  const wakingState = () => {
    let state: boolean | undefined;
    const Probe = (): null => {
      state = useServerWaking();
      return null;
    };
    render(React.createElement(Probe));
    return () => state;
  };

  it("keeps retrying a waking server past the normal limit, then succeeds", async () => {
    const isWaking = wakingState();
    for (let i = 0; i < 6; i++) {
      adapter.mockImplementationOnce(
        i % 2 ? mockNetworkError() : mockErrorResponse(503),
      );
    }
    adapter.mockImplementationOnce(mockSuccessResponse({ ok: true }));

    const promise = client.get("/test");
    await act(async () => vi.advanceTimersByTimeAsync(1));
    expect(isWaking()).toBe(true);

    await act(async () => vi.advanceTimersByTimeAsync(60_000));
    const response = await promise;

    expect(response.data).toEqual({ ok: true });
    expect(adapter).toHaveBeenCalledTimes(7);
    await act(async () => {});
    expect(isWaking()).toBe(false);
  });

  it("gives up once the wake budget is spent", async () => {
    const isWaking = wakingState();
    adapter.mockImplementation(mockErrorResponse(502));

    let caught: unknown;
    const promise = client.get("/test").catch((e: unknown) => {
      caught = e;
    });
    await act(async () => vi.advanceTimersByTimeAsync(89_000));
    expect(caught).toBeUndefined();

    await act(async () => vi.advanceTimersByTimeAsync(10_000));
    await promise;

    expect((caught as Error).message).toMatch(/status code 502/);
    await act(async () => {});
    expect(isWaking()).toBe(false);
  });

  it("retries an idempotent checkout when the payments host is unavailable", async () => {
    adapter
      .mockImplementationOnce((config: InternalAxiosRequestConfig) => {
        const response: AxiosResponse = {
          status: 502,
          data: { error: { code: "CHAIN_UNAVAILABLE" } },
          statusText: "",
          headers: {},
          config,
          request: {},
        };
        return Promise.reject(
          new AxiosError(
            "Request failed with status code 502",
            AxiosError.ERR_BAD_RESPONSE,
            config,
            undefined,
            response,
          ),
        );
      })
      .mockImplementationOnce(mockSuccessResponse({ ok: true }));

    const promise = client.post(
      "/webthree/create-payment-intent",
      {},
      {
        idempotent: true,
      },
    );
    await vi.advanceTimersByTimeAsync(400);
    const response = await promise;

    expect(response.data).toEqual({ ok: true });
    expect(adapter).toHaveBeenCalledTimes(2);
  });

  it("does not retry a checkout 502 that is not an upstream outage", async () => {
    adapter.mockImplementation((config: InternalAxiosRequestConfig) => {
      const response: AxiosResponse = {
        status: 502,
        data: { error: { code: "PAYMENT_MISMATCH" } },
        statusText: "",
        headers: {},
        config,
        request: {},
      };
      return Promise.reject(
        new AxiosError(
          "Request failed with status code 502",
          AxiosError.ERR_BAD_RESPONSE,
          config,
          undefined,
          response,
        ),
      );
    });

    let caught: unknown;
    await client
      .post("/webthree/create-payment-intent", {}, { idempotent: true })
      .catch((error: unknown) => {
        caught = error;
      });

    expect((caught as Error).message).toMatch(/status code 502/);
    expect(adapter).toHaveBeenCalledTimes(1);
  });

  it("treats the API's own 503 errors as real, and does not retry them", async () => {
    adapter.mockImplementation((config: InternalAxiosRequestConfig) => {
      const response: AxiosResponse = {
        status: 503,
        data: { error: { code: "REWARDS_NOT_CONFIGURED" } },
        statusText: "",
        headers: {},
        config,
        request: {},
      };
      return Promise.reject(
        new AxiosError(
          "Request failed with status code 503",
          AxiosError.ERR_BAD_RESPONSE,
          config,
          undefined,
          response,
        ),
      );
    });

    let caught: unknown;
    const promise = client.get("/test").catch((e: unknown) => {
      caught = e;
    });
    await vi.advanceTimersByTimeAsync(1_200);
    await promise;

    expect((caught as Error).message).toMatch(/status code 503/);
    expect(adapter).toHaveBeenCalledTimes(1);
  });
});
describe("aborted requests", () => {
  it("never retries or shows the waking notice for an aborted request", async () => {
    let waking: boolean | undefined;
    const Probe = (): null => {
      waking = useServerWaking();
      return null;
    };
    render(React.createElement(Probe));
    // In flight until aborted, like a search superseded by the next keystroke.
    adapter.mockImplementation((config) => {
      if (!config.signal) {
        return Promise.reject(new Error("Expected an abort signal."));
      }
      const { signal } = config;
      if (!signal.addEventListener) {
        return Promise.reject(new Error("Expected an event-capable signal."));
      }
      return new Promise((_, reject) =>
        signal.addEventListener!("abort", () =>
          reject(new axios.CanceledError(undefined, config)),
        ),
      );
    });
    const controller = new AbortController();

    const settled = client
      .get("/search", { signal: controller.signal })
      .catch((error: unknown) => error);
    await act(async () => controller.abort());

    expect(await settled).toBeInstanceOf(axios.CanceledError);
    expect(waking).toBe(false);
    expect(adapter).toHaveBeenCalledTimes(1);
  });

  it("drops the waking notice as soon as a waiting request is aborted", async () => {
    let waking: boolean | undefined;
    const Probe = (): null => {
      waking = useServerWaking();
      return null;
    };
    render(React.createElement(Probe));
    const controller = new AbortController();
    adapter.mockImplementation(mockNetworkError());

    const settled = client
      .get("/search", { signal: controller.signal })
      .catch((error: unknown) => error);
    await act(async () => vi.advanceTimersByTimeAsync(0));
    expect(waking).toBe(true);

    // No timers advanced: the abort alone ends the wait.
    await act(async () => controller.abort());
    expect(await settled).toBeInstanceOf(axios.CanceledError);
    expect(waking).toBe(false);
    // Axios refuses the aborted retry before it reaches the network.
    expect(adapter).toHaveBeenCalledTimes(1);
  });
});
