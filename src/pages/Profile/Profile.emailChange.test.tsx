import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";

// Every login code goes to the account's email, so an account can't change
// its own: the profile form never sends it, and the only route to a change
// is a request to support, which an admin confirms with the current address.

const mocks = vi.hoisted(() => ({
  fetchAccount: vi.fn(),
  updateAccount: vi.fn(),
  changePassword: vi.fn(),
  deleteAccount: vi.fn(),
  fetchTeamMembersPage: vi.fn(),
  requestTeamMemberOtp: vi.fn(),
  addTeamMember: vi.fn(),
  removeTeamMember: vi.fn(),
}));

vi.mock("../../api/accountApi", () => mocks);

const productMocks = vi.hoisted(() => ({ fetchMyProducts: vi.fn() }));
vi.mock("../../api/storeApi", () => productMocks);

import authReducer from "../../redux/authSlice";
import Profile from "./Profile";

const USER = { id: "u1", username: "alice", email: "alice@example.com" };

// Stands in for the Contact page: shows what it was opened with.
const ContactStub = () => {
  const { state } = useLocation();
  return <p data-testid="contact-prefill">{state?.prefill?.message}</p>;
};

const renderProfile = () =>
  render(
    <Provider
      store={configureStore({
        reducer: { auth: authReducer },
        preloadedState: { auth: { user: USER } },
      })}
    >
      <MemoryRouter initialEntries={["/account/profile"]}>
        <Routes>
          <Route path="/account/profile" element={<Profile />} />
          <Route path="/contact" element={<ContactStub />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchAccount.mockResolvedValue(USER);
  mocks.fetchTeamMembersPage.mockResolvedValue({ members: [], totalCount: 0 });
  mocks.requestTeamMemberOtp.mockResolvedValue({ message: "Code sent" });
  productMocks.fetchMyProducts.mockResolvedValue([]);
});

describe("Profile — email", () => {
  it("shows a profile skeleton while the account is loading", async () => {
    const account = deferred<typeof USER>();
    mocks.fetchAccount.mockReturnValue(account.promise);
    renderProfile();

    expect(document.querySelector('[aria-busy="true"]')).toBeInTheDocument();
    expect(screen.queryByLabelText(/^username/i)).not.toBeInTheDocument();

    account.resolve(USER);
    expect(await screen.findByLabelText(/^username/i)).toBeInTheDocument();
  });

  it("finishes loading after refreshing the signed-in account", async () => {
    renderProfile();

    expect(await screen.findByLabelText(/^username/i)).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(mocks.fetchAccount).toHaveBeenCalledTimes(1);
    expect(
      document.querySelector('[aria-busy="true"]'),
    ).not.toBeInTheDocument();
  });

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

  it("the email field can't be edited directly", async () => {
    renderProfile();
    expect(await screen.findByLabelText(/^email/i)).toHaveAttribute("readonly");
  });

  it("a change is requested through Contact, drafted with the current address", async () => {
    const user = userEvent.setup();
    renderProfile();
    await screen.findByDisplayValue("alice@example.com");

    await user.click(
      screen.getByRole("link", { name: "Request an email change" }),
    );

    const prefill = await screen.findByTestId("contact-prefill");
    expect(prefill).toHaveTextContent("alice@example.com");
    expect(prefill).toHaveTextContent("alice");
  });

  it("offers no way to change the email in place", async () => {
    renderProfile();
    await screen.findByDisplayValue("alice@example.com");
    expect(screen.queryByRole("button", { name: /change email/i })).toBeNull();
    expect(screen.queryByLabelText(/new email/i)).toBeNull();
  });
});

describe("Profile — team members", () => {
  it("renders the aligned member count footer when the team has members", async () => {
    mocks.fetchTeamMembersPage.mockResolvedValue({
      members: [
        { id: "m1", username: "scanner", email: "scanner@example.com" },
        { id: "m2", username: "helper", email: "helper@example.com" },
      ],
      totalCount: 2,
    });

    render(
      <Provider
        store={configureStore({
          reducer: { auth: authReducer },
          preloadedState: { auth: { user: USER } },
        })}
      >
        <MemoryRouter initialEntries={["/account/profile?tab=team"]}>
          <Routes>
            <Route path="/account/profile" element={<Profile />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    expect(await screen.findByText("2 team members")).toBeInTheDocument();
    expect(screen.getByText("scanner@example.com")).toBeInTheDocument();
    expect(screen.getByText("helper@example.com")).toBeInTheDocument();
  });

  it("adds a team member and refreshes the list", async () => {
    const user = userEvent.setup();
    mocks.addTeamMember.mockResolvedValue({ username: "scanner" });
    mocks.fetchTeamMembersPage
      .mockResolvedValueOnce({ members: [], totalCount: 0 })
      .mockResolvedValueOnce({
        members: [
          { id: "m1", username: "scanner", email: "scanner@example.com" },
        ],
        totalCount: 1,
      });

    render(
      <Provider
        store={configureStore({
          reducer: { auth: authReducer },
          preloadedState: { auth: { user: USER } },
        })}
      >
        <MemoryRouter initialEntries={["/account/profile?tab=team"]}>
          <Routes>
            <Route path="/account/profile" element={<Profile />} />
          </Routes>
        </MemoryRouter>
      </Provider>,
    );

    const username = await screen.findByLabelText("Username");
    await user.type(username, "scanner");
    await user.click(screen.getByRole("button", { name: "Add member" }));

    await waitFor(() =>
      expect(mocks.requestTeamMemberOtp).toHaveBeenCalledWith("scanner"),
    );
    expect(
      screen.getByRole("heading", { name: "Confirm new team member" }),
    ).toBeInTheDocument();
    await user.type(
      screen.getByRole("textbox", { name: "6-digit code" }),
      "123456",
    );
    await user.click(
      screen.getByRole("button", { name: "Verify and add scanner" }),
    );

    await waitFor(() =>
      expect(mocks.addTeamMember).toHaveBeenCalledWith("scanner", "123456"),
    );
    expect(await screen.findByText("scanner@example.com")).toBeInTheDocument();
    expect(screen.getByText("1 team member")).toBeInTheDocument();
  });
});
