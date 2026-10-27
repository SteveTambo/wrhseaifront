import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import Login from "./Login";
import authReducer from "../../redux/authSlice";

const mocks = vi.hoisted(() => ({
  login: vi.fn(),
  verifyLoginOtp: vi.fn(),
}));

vi.mock("../../api/authApi", () => mocks);

const Landing = () => <p>Landed on {useLocation().pathname}</p>;

const renderLogin = (
  entry: string | { pathname: string; state?: unknown } = "/login",
) =>
  render(
    <Provider store={configureStore({ reducer: { auth: authReducer } })}>
      <MemoryRouter initialEntries={[entry]}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="*" element={<Landing />} />
        </Routes>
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
      document.querySelector<HTMLInputElement>('input[name="password"]')!,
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
      document.querySelector<HTMLInputElement>('input[name="password"]')!,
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

  it("keeps all six digits of a code pasted from the email's digit tiles", async () => {
    const user = userEvent.setup();
    renderLogin();

    await user.type(screen.getByLabelText(/username or email/i), "merchant");
    await user.type(
      document.querySelector<HTMLInputElement>('input[name="password"]')!,
      "password123",
    );
    await user.click(screen.getByRole("button", { name: /^log in$/i }));
    const code = await screen.findByRole("textbox", { name: /6-digit code/i });

    await user.click(code);
    await user.paste(" 1\t2\t3\t4\t5\t6 ");

    expect(code).toHaveValue("123456");
    expect(screen.getByRole("button", { name: /verify/i })).toBeEnabled();
  });

  it("shows the confirmation passed by the password reset page", () => {
    renderLogin({
      pathname: "/login",
      state: { message: "Password reset successfully. You can now sign in." },
    });

    expect(
      screen.getByText("Password reset successfully. You can now sign in."),
    ).toBeInTheDocument();
  });

  it("returns to the protected page after resending the code", async () => {
    const user = userEvent.setup();
    renderLogin({
      pathname: "/login",
      state: { from: { pathname: "/account/store/tickets", search: "" } },
    });

    await user.type(screen.getByLabelText(/username or email/i), "merchant");
    await user.type(
      document.querySelector<HTMLInputElement>('input[name="password"]')!,
      "password123",
    );
    await user.click(screen.getByRole("button", { name: /^log in$/i }));
    const code = await screen.findByRole("textbox", { name: /6-digit code/i });

    await user.click(screen.getByRole("button", { name: /resend code/i }));
    await screen.findByText(/new code is on its way/i);
    await user.type(code, "123456");
    await user.click(screen.getByRole("button", { name: /verify/i }));

    expect(
      await screen.findByText("Landed on /account/store/tickets"),
    ).toBeInTheDocument();
  });
});
