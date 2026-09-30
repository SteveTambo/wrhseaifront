// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { describe, it, expect, vi, beforeEach } from "vitest";
import axios, { AxiosError } from "axios";
import {
  attachSessionExpiry,
  onSessionEnded,
  isSessionEnded,
  SESSION_ENDED,
} from "./sessionExpiry";

// A real axios client whose "server" always answers with the given status
// and body, so the interceptor runs exactly as it does in the app.
const clientAnswering = (status, data) =>
  attachSessionExpiry(
    axios.create({
      adapter: async (config) => {
        const response = {
          status,
          data,
          statusText: "",
          headers: {},
          config,
          request: {},
        };
        throw new AxiosError(
          `Request failed with status code ${status}`,
          AxiosError.ERR_BAD_REQUEST,
          config,
          {},
          response,
        );
      },
    }),
  );

describe("session expiry", () => {
  const ended = vi.fn();

  beforeEach(() => {
    ended.mockClear();
    onSessionEnded(ended);
  });

  // The bug: an expired cookie left the app "signed in" with every account
  // call failing, and Store setup unable to read the saved payments key.
  it("signs the browser out when the API says the session has ended", async () => {
    const client = clientAnswering(401, {
      message: "Not Authenticated!",
      code: SESSION_ENDED,
    });
    await expect(
      client.get("/webthree/tenant-payment-config/my-key"),
    ).rejects.toBeInstanceOf(AxiosError);
    expect(ended).toHaveBeenCalledTimes(1);
  });

  it("does the same for an expired or invalid token (403)", async () => {
    const client = clientAnswering(403, {
      message: "Token is not Valid!",
      code: SESSION_ENDED,
    });
    await expect(client.get("/orders/mine")).rejects.toBeTruthy();
    expect(ended).toHaveBeenCalledTimes(1);
  });

  it("leaves ordinary 401s and 403s to the caller", async () => {
    // A merchant who hasn't registered a payments key yet.
    await expect(
      clientAnswering(403, {
        message:
          "Register your tenant API key via Payments setup before managing your catalog.",
      }).get("/orders/mine"),
    ).rejects.toBeTruthy();
    // The payments-key route's own missing-header answer.
    await expect(
      clientAnswering(401, { message: "Missing tenant API key." }).put(
        "/webthree/tenant-payment-config/me",
      ),
    ).rejects.toBeTruthy();
    await expect(
      clientAnswering(400, { message: "Invalid credentials." }).post(
        "/auth/login",
      ),
    ).rejects.toBeTruthy();
    expect(ended).not.toHaveBeenCalled();
  });

  it("keeps the user signed in when the request opted out, and still rejects", async () => {
    const client = clientAnswering(401, {
      message: "Not Authenticated!",
      code: SESSION_ENDED,
    });
    await expect(
      client.get("/stores/me/mine", { keepSessionOnExpiry: true }),
    ).rejects.toBeInstanceOf(AxiosError);
    expect(ended).not.toHaveBeenCalled();
    // The opt-out is per request: the next call without it still signs out.
    await expect(client.get("/orders/mine")).rejects.toBeTruthy();
    expect(ended).toHaveBeenCalledTimes(1);
  });

  it("recognises an ended session from the error alone", () => {
    expect(
      isSessionEnded({ response: { data: { code: SESSION_ENDED } } }),
    ).toBe(true);
    expect(isSessionEnded({ response: { status: 403, data: {} } })).toBe(false);
    expect(isSessionEnded(new Error("network down"))).toBe(false);
  });
});
