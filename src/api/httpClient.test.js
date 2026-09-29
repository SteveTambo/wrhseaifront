// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { onSessionEnded } from "../lib/sessionExpiry";
import { http } from "./httpClient";
import { makeRequest } from "../makeRequest";
import { writeClient } from "./storeApiClient";

const failWith = (status, data) => (config) =>
  Promise.reject(
    Object.assign(new Error(String(status)), {
      config,
      response: status === undefined ? undefined : { status, data, config },
    }),
  );

describe("shared API client", () => {
  beforeEach(() => onSessionEnded(() => {}));

  it("is the same instance behind makeRequest and writeClient", () => {
    expect(makeRequest).toBe(http);
    expect(writeClient).toBe(http);
  });

  it.each([
    ["makeRequest", makeRequest],
    ["writeClient", writeClient],
  ])(
    "%s signs the user out when the API answers SESSION_ENDED in its error envelope",
    async (_name, client) => {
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
      const getAdapter = vi.fn(failWith(503, {}));
      const getResult = http.get("/products", { adapter: getAdapter });
      const assertion = expect(getResult).rejects.toBeTruthy();
      await vi.runAllTimersAsync();
      await assertion;
      expect(getAdapter).toHaveBeenCalledTimes(3);

      const postAdapter = vi.fn(failWith(503, {}));
      await expect(
        http.post("/orders", {}, { adapter: postAdapter }),
      ).rejects.toBeTruthy();
      expect(postAdapter).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});
