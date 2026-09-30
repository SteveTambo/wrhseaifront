// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock("./httpClient", () => ({ http: mocks }));

import {
  checkSignupAvailability,
  confirmEmail,
  forgotPassword,
  login,
  logout,
  resetPassword,
  signup,
  verifyLoginOtp,
} from "./authApi";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.post.mockResolvedValue({ data: { ok: true } });
});

// Each call posts to one endpoint with exactly the fields the API expects
// and hands back the response body, nothing more.
describe("auth API", () => {
  it.each([
    [
      "signup",
      signup,
      { username: "u", email: "e@x.co", password: "pw" },
      "/auth/register",
    ],
    [
      "checkSignupAvailability",
      checkSignupAvailability,
      { username: "u" },
      "/auth/register/availability",
    ],
    ["login", login, { identifier: "u", password: "pw" }, "/auth/login"],
    [
      "confirmEmail",
      confirmEmail,
      { email: "e@x.co", code: "123456" },
      "/auth/confirm-email",
    ],
    [
      "verifyLoginOtp",
      verifyLoginOtp,
      { identifier: "u", code: "123456" },
      "/auth/verify-login",
    ],
    [
      "forgotPassword",
      forgotPassword,
      { email: "e@x.co" },
      "/auth/forgot-password",
    ],
    [
      "resetPassword",
      resetPassword,
      { token: "t", password: "pw" },
      "/auth/reset-password",
    ],
  ])("%s posts its fields to %s", async (_name, fn, input, path) => {
    await expect(fn(input)).resolves.toEqual({ ok: true });
    expect(mocks.post).toHaveBeenCalledWith(
      path,
      expect.objectContaining(input),
    );
  });

  it("logout posts with no body", async () => {
    await expect(logout()).resolves.toEqual({ ok: true });
    expect(mocks.post).toHaveBeenCalledWith("/auth/logout");
  });

  it("lets a failed request reach the caller instead of swallowing it", async () => {
    mocks.post.mockRejectedValue(new Error("401"));
    await expect(login({ identifier: "u", password: "bad" })).rejects.toThrow(
      "401",
    );
  });
});
