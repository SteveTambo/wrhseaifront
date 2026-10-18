import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import authReducer from "../../redux/authSlice";
import ResetPassword from "./ResetPassword";

const resetPassword = vi.fn();
vi.mock("../../api/authApi", () => ({
  resetPassword: (...args: unknown[]) => resetPassword(...args),
}));

function LoginState() {
  const location = useLocation();
  return (
    <div data-testid="login-state">{location.state?.message || "login"}</div>
  );
}

function renderPage(path: string) {
  return render(
    <Provider store={configureStore({ reducer: { auth: authReducer } })}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/login" element={<LoginState />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
}

function passwordFields() {
  return {
    password: document.querySelector<HTMLInputElement>(
      'input[name="password"]',
    )!,
    confirmation: document.querySelector<HTMLInputElement>(
      'input[name="passwordConfirmation"]',
    )!,
  };
}

describe("ResetPassword", () => {
  beforeEach(() => resetPassword.mockReset());

  it("rejects a reset link without a token before exposing the form", () => {
    renderPage("/reset-password");
    expect(
      screen.getByRole("heading", { name: "Invalid reset link" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Request a new reset link" }),
    ).toHaveAttribute("href", "/forgot-password");
  });

  it("keeps mismatched passwords in the form and makes no request", async () => {
    const user = userEvent.setup();
    renderPage("/reset-password?token=reset-token");
    const { password, confirmation } = passwordFields();
    await user.type(password, "password-one");
    await user.type(confirmation, "password-two");
    await user.click(screen.getByRole("button", { name: "Reset password" }));
    expect(screen.getByText("Passwords don't match.")).toBeInTheDocument();
    expect(resetPassword).not.toHaveBeenCalled();
  });

  it("submits the token and routes to login only after success", async () => {
    const user = userEvent.setup();
    resetPassword.mockResolvedValue({ message: "ok" });
    renderPage("/reset-password?token=reset-token");
    const { password, confirmation } = passwordFields();
    await user.type(password, "password-one");
    await user.type(confirmation, "password-one");
    await user.click(screen.getByRole("button", { name: "Reset password" }));
    expect(resetPassword).toHaveBeenCalledWith({
      token: "reset-token",
      password: "password-one",
    });
    expect(await screen.findByTestId("login-state")).toHaveTextContent(
      "Password reset successfully",
    );
  });
});
