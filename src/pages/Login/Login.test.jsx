// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import Login from "./Login";
import authReducer from "../../redux/authSlice";

const mocks = vi.hoisted(() => ({
  login: vi.fn(),
  verifyLoginOtp: vi.fn(),
}));

vi.mock("../../api/authApi", () => mocks);

const renderLogin = () =>
  render(
    <Provider store={configureStore({ reducer: { auth: authReducer } })}>
      <MemoryRouter initialEntries={["/login"]}>
        <Login />
      </MemoryRouter>
    </Provider>,
  );

describe("Login", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.login.mockResolvedValue({ message: "Code sent" });
    mocks.verifyLoginOtp.mockResolvedValue({
      id: "user-1",
      username: "merchant",
      email: "merchant@example.com",
    });
  });

  it("moves to OTP verification after valid credentials", async () => {
    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText(/username or email/i), "merchant");
    await user.type(
      document.querySelector('input[name="password"]'),
      "password123",
    );
    await user.click(screen.getByRole("button", { name: /^log in$/i }));

    expect(
      await screen.findByRole("textbox", { name: /6-digit code/i }),
    ).toBeInTheDocument();
    expect(mocks.login).toHaveBeenCalledWith({
      identifier: "merchant",
      password: "password123",
    });
  });

  it("verifies the OTP and stores the returned account", async () => {
    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText(/username or email/i), "merchant");
    await user.type(
      document.querySelector('input[name="password"]'),
      "password123",
    );
    await user.click(screen.getByRole("button", { name: /^log in$/i }));
    const code = await screen.findByRole("textbox", { name: /6-digit code/i });

    await user.type(code, "123456");
    await user.click(screen.getByRole("button", { name: /verify/i }));

    await waitFor(() =>
      expect(mocks.verifyLoginOtp).toHaveBeenCalledWith({
        identifier: "merchant",
        code: "123456",
      }),
    );
  });
});
