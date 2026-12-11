import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import axios, {
  AxiosError,
  type AxiosAdapter,
  type AxiosInstance,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios";
import { attachIdempotentRetry } from "./httpRetry";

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

const upstreamError =
  (code: string): AxiosAdapter =>
  (config: InternalAxiosRequestConfig) => {
    const response: AxiosResponse = {
      status: 502,
      data: { error: { code } },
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
  };

describe("upstream checkout retries", () => {
  it("retries an idempotent checkout when the payments host is unavailable", async () => {
    adapter
      .mockImplementationOnce(upstreamError("CHAIN_UNAVAILABLE"))
      .mockImplementationOnce((config) =>
        Promise.resolve({
          data: { ok: true },
          status: 200,
          statusText: "",
          headers: {},
          config,
          request: {},
        }),
      );

    const promise = client.post("/pay", {}, { idempotent: true });
    await vi.advanceTimersByTimeAsync(400);
    await expect(promise).resolves.toMatchObject({ data: { ok: true } });
    expect(adapter).toHaveBeenCalledTimes(2);
  });

  it("does not retry a checkout 502 that is not an upstream outage", async () => {
    adapter.mockImplementation(upstreamError("PAYMENT_MISMATCH"));
    await expect(client.post("/pay", {}, { idempotent: true })).rejects.toThrow(
      /status code 502/,
    );
    expect(adapter).toHaveBeenCalledTimes(1);
  });
});
