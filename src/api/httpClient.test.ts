import { describe, it, expect, vi, beforeEach } from "vitest";
import { AxiosError, type AxiosAdapter, type AxiosResponse } from "axios";
import { onSessionEnded } from "../lib/sessionExpiry";
import { http } from "./httpClient";
import { makeRequest } from "../makeRequest";
import { writeClient } from "./storeApiClient";

const failWith =
  (status: number | undefined, data: unknown): AxiosAdapter =>
  (config) => {
    if (status === undefined) {
      return Promise.reject(
        new AxiosError("Network Error", AxiosError.ERR_NETWORK, config),
      );
    }
    const response: AxiosResponse = {
      status,
      data,
      statusText: "",
      headers: {},
      config,
      request: {},
    };
    return Promise.reject(
      new AxiosError(
        String(status),
        AxiosError.ERR_BAD_RESPONSE,
        config,
        undefined,
        response,
      ),
    );
  };

describe("shared API client", () => {
  beforeEach(() => onSessionEnded(() => {}));

  it("is the same instance behind makeRequest and writeClient", () => {
    expect(makeRequest).toBe(http);
    expect(writeClient).toBe(http);
  });

  it.each([
    ["makeRequest", makeRequest],
    ["writeClient", writeClient],
  ] as const)(
    "%s signs the user out when the API answers SESSION_ENDED in its error envelope",
    async (_name: string, client) => {
      const handler = vi.fn();
      onSessionEnded(handler);

      await expect(
        client.post(
          "/orders",
          {},
          {
            adapter: failWith(401, {
              error: { code: "SESSION_ENDED", message: "Please sign in" },
            }),
          },
        ),
      ).rejects.toBeTruthy();

      expect(handler).toHaveBeenCalledTimes(1);
    },
  );

  it("does not sign out for an ordinary 401", async () => {
    const handler = vi.fn();
    onSessionEnded(handler);

    await expect(
      http.get("/account/me", {
        adapter: failWith(401, { error: { code: "TENANT_KEY_MISSING" } }),
      }),
    ).rejects.toBeTruthy();

    expect(handler).not.toHaveBeenCalled();
  });

  it("retries a failed GET but never a POST", async () => {
    vi.useFakeTimers();
    try {
      const getAdapter = vi.fn<AxiosAdapter>(failWith(500, {}));
      const getResult = http.get("/products", { adapter: getAdapter });
      const assertion = expect(getResult).rejects.toBeTruthy();
      await vi.runAllTimersAsync();
      await assertion;
      expect(getAdapter).toHaveBeenCalledTimes(3);

      const postAdapter = vi.fn<AxiosAdapter>(failWith(500, {}));
      await expect(
        http.post("/orders", {}, { adapter: postAdapter }),
      ).rejects.toBeTruthy();
      expect(postAdapter).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
