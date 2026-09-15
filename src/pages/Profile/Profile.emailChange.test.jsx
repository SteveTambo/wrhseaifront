import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { MemoryRouter } from "react-router-dom";

// Every login code goes to the account's email, so the address must never
// change on the strength of a session alone: the profile form no longer
// sends it, and the dedicated dialog only changes it once the code emailed
// to the new address comes back.

const mocks = vi.hoisted(() => ({
  fetchAccount: vi.fn(),
  updateAccount: vi.fn(),
  requestEmailChange: vi.fn(),
  confirmEmailChange: vi.fn(),
  changePassword: vi.fn(),
  deleteAccount: vi.fn(),
}));

vi.mock("../../api/accountApi", () => mocks);

import authReducer from "../../redux/authSlice";
import Profile from "./Profile";

const USER = { id: "u1", username: "alice", email: "alice@example.com" };

const renderProfile = () =>
  render(
    <Provider store={configureStore({ reducer: { auth: authReducer }, preloadedState: { auth: { user: USER } } })}>
      <MemoryRouter>
        <Profile />
      </MemoryRouter>
    </Provider>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchAccount.mockResolvedValue(USER);
});

describe("Profile — email change", () => {
  it("saving the profile sends the username and never the email", async () => {
    const user = userEvent.setup();
    mocks.updateAccount.mockResolvedValue({ ...USER, username: "alice2" });
    renderProfile();

    const username = await screen.findByLabelText(/^username/i);
    await user.clear(username);
    await user.type(username, "alice2");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(mocks.updateAccount).toHaveBeenCalledTimes(1));
    expect(mocks.updateAccount).toHaveBeenCalledWith({ username: "alice2" });
  });

  it("changes the email only after the code sent to the new address is confirmed", async () => {
    const user = userEvent.setup();
    mocks.requestEmailChange.mockResolvedValue({ message: "sent" });
    mocks.confirmEmailChange.mockResolvedValue({ ...USER, email: "new@example.com" });
    renderProfile();

    await user.click(await screen.findByRole("button", { name: "Change email" }));
    await user.type(screen.getByLabelText(/^new email/i), "new@example.com");
    await user.type(screen.getByLabelText(/^password/i), "hunter22");
    await user.click(screen.getByRole("button", { name: "Send code" }));

    await waitFor(() =>
      expect(mocks.requestEmailChange).toHaveBeenCalledWith({ newEmail: "new@example.com", password: "hunter22" }),
    );
    expect(mocks.confirmEmailChange).not.toHaveBeenCalled();

    await user.type(await screen.findByLabelText(/^6-digit code/i), "123456");
    await user.click(screen.getByRole("button", { name: "Confirm email" }));

    await waitFor(() =>
      expect(mocks.confirmEmailChange).toHaveBeenCalledWith({ newEmail: "new@example.com", code: "123456" }),
    );
    await waitFor(() => expect(screen.getByLabelText(/^email/i)).toHaveValue("new@example.com"));
  });

  it("the email field can't be edited directly", async () => {
    renderProfile();
    expect(await screen.findByLabelText(/^email/i)).toHaveAttribute("readonly");
  });
});
