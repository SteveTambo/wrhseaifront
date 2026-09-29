// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import Signup from "./Signup";

const mocks = vi.hoisted(() => ({
  checkSignupAvailability: vi.fn(),
  signup: vi.fn(),
  confirmEmail: vi.fn(),
}));

vi.mock("../../api/authApi", () => mocks);

describe("Signup", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.checkSignupAvailability.mockResolvedValue({
      usernameAvailable: true,
      emailAvailable: true,
    });
    mocks.signup.mockResolvedValue({ message: "Check your email" });
  });

  it("checks entered identifiers and blocks a duplicate email", async () => {
    const user = userEvent.setup();
    mocks.checkSignupAvailability.mockImplementation(({ email }) =>
      Promise.resolve({
        usernameAvailable: true,
        emailAvailable: email ? false : null,
      }),
    );

    render(
      <MemoryRouter>
        <Signup />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/username/i), "newmerchant");
    await user.type(
      screen.getByRole("textbox", { name: /email/i }),
      "used@example.com",
    );
    await user.type(
      document.querySelector('input[name="password"]'),
      "password123",
    );

    expect(
      await screen.findByText("This email is already used."),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /sign up/i })).toBeDisabled();
    expect(mocks.signup).not.toHaveBeenCalled();
  });

  it("submits after username and email are confirmed available", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <Signup />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/username/i), "newmerchant");
    await user.type(
      screen.getByRole("textbox", { name: /email/i }),
      "new@example.com",
    );
    await user.type(
      document.querySelector('input[name="password"]'),
      "password123",
    );

    const submit = screen.getByRole("button", { name: /sign up/i });
    await waitFor(() => expect(submit).toBeEnabled());
    await user.click(submit);

    await waitFor(() =>
      expect(mocks.signup).toHaveBeenCalledWith({
        username: "newmerchant",
        email: "new@example.com",
        password: "password123",
      }),
    );
  });

  it("shows the API's temporary confirmation error instead of blaming the OTP", async () => {
    const user = userEvent.setup();
    mocks.confirmEmail.mockRejectedValue({
      response: {
        data: {
          code: "SIGNUP_UNAVAILABLE",
          message:
            "Email confirmation is temporarily unavailable. Please try again later.",
        },
      },
    });
    render(
      <MemoryRouter>
        <Signup />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/username/i), "newmerchant");
    await user.type(
      screen.getByRole("textbox", { name: /email/i }),
      "new@example.com",
    );
    await user.type(
      document.querySelector('input[name="password"]'),
      "password123",
    );
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /sign up/i })).toBeEnabled(),
    );
    await user.click(screen.getByRole("button", { name: /sign up/i }));
    await user.type(await screen.findByLabelText(/6-digit code/i), "123456");
    await user.click(screen.getByRole("button", { name: "Confirm" }));

    expect(
      await screen.findByText(
        "Email confirmation is temporarily unavailable. Please try again later.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/code is invalid or has expired/i),
    ).not.toBeInTheDocument();
  });
});
