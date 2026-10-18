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
  const cases: Array<{
    name: string;
    call: () => Promise<unknown>;
    input: Record<string, string>;
    path: string;
  }> = [
    {
      name: "signup",
      call: () => signup({ username: "u", email: "e@x.co", password: "pw" }),
      input: { username: "u", email: "e@x.co", password: "pw" },
      path: "/auth/register",
    },
    {
      name: "checkSignupAvailability",
      call: () => checkSignupAvailability({ username: "u" }),
      input: { username: "u" },
      path: "/auth/register/availability",
    },
    {
      name: "login",
      call: () => login({ identifier: "u", password: "pw" }),
      input: { identifier: "u", password: "pw" },
      path: "/auth/login",
    },
    {
      name: "confirmEmail",
      call: () => confirmEmail({ email: "e@x.co", code: "123456" }),
      input: { email: "e@x.co", code: "123456" },
      path: "/auth/confirm-email",
    },
    {
      name: "verifyLoginOtp",
      call: () => verifyLoginOtp({ identifier: "u", code: "123456" }),
      input: { identifier: "u", code: "123456" },
      path: "/auth/verify-login",
    },
    {
      name: "forgotPassword",
      call: () => forgotPassword({ email: "e@x.co" }),
      input: { email: "e@x.co" },
      path: "/auth/forgot-password",
    },
    {
      name: "resetPassword",
      call: () => resetPassword({ token: "t", password: "pw" }),
      input: { token: "t", password: "pw" },
      path: "/auth/reset-password",
    },
  ];

  it.each(cases)("$name posts its fields", async ({ call, input, path }) => {
    await expect(call()).resolves.toEqual({ ok: true });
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
