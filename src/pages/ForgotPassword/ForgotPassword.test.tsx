import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

const { forgotPassword } = vi.hoisted(() => ({ forgotPassword: vi.fn() }));
vi.mock("../../api/authApi", () => ({ forgotPassword }));

import ForgotPassword from "./ForgotPassword";

const renderPage = () =>
  render(
    <MemoryRouter>
      <ForgotPassword />
    </MemoryRouter>,
  );

describe("ForgotPassword", () => {
  beforeEach(() => forgotPassword.mockReset());

  it("gives the same confirmation whether or not the account exists", async () => {
    const user = userEvent.setup();
    forgotPassword.mockResolvedValue({});
    renderPage();
    await user.type(screen.getByLabelText(/Email/), "ada@example.com");
    await user.click(screen.getByRole("button", { name: "Send reset link" }));
    expect(
      await screen.findByText(/If an account exists for that email/),
    ).toBeInTheDocument();
    expect(forgotPassword).toHaveBeenCalledWith({ email: "ada@example.com" });
    expect(
      screen.queryByRole("button", { name: "Send reset link" }),
    ).toBeNull();
  });

  it("shows a failure and lets the user try again", async () => {
    const user = userEvent.setup();
    forgotPassword
      .mockRejectedValueOnce(
        Object.assign(new Error("429"), {
          response: { data: { message: "Too many requests." } },
        }),
      )
      .mockResolvedValueOnce({});
    renderPage();
    await user.type(screen.getByLabelText(/Email/), "ada@example.com");
    await user.click(screen.getByRole("button", { name: "Send reset link" }));
    expect(await screen.findByText("Too many requests.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Send reset link" }));
    expect(
      await screen.findByText(/If an account exists for that email/),
    ).toBeInTheDocument();
  });
});
