import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, act, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { queryClient } from "../../lib/queryClient";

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
const storeMocks = vi.hoisted(() => ({
  fetchMyProducts: vi.fn(),
  fetchMySavedTenantApiKey: vi.fn(),
  fetchMyCategories: vi.fn(),
  fetchMyStoreProfile: vi.fn(),
  setMyStoreProfile: vi.fn(),
}));
vi.mock("../../api/accountApi", () => mocks);
vi.mock("../../api/storeApi", () => storeMocks);
vi.mock("../../api/storeProfileApi", () => storeMocks);
vi.mock("../../components/MerchantSidebar/MerchantSidebar", () => ({
  default: () => <div>Sidebar</div>,
}));
vi.mock("../StoreSetup/StoreProfileForm", () => ({
  default: () => <div>Own store details</div>,
}));
vi.mock("../StoreSetup/CategoriesManager", () => ({
  default: () => <div>Own store categories</div>,
}));
import authReducer from "../../redux/authSlice";
import Profile from "./Profile";
import StoreSetupLayout from "../StoreSetup/StoreSetupLayout";

const userAccount = {
  id: "owner",
  username: "merchant",
  email: "owner@example.test",
};
const member = (id: string) => ({
  id,
  userId: `user-${id}`,
  username: id,
  email: `${id}@example.test`,
});
const renderProfile = () =>
  render(
    <Provider
      store={configureStore({
        reducer: { auth: authReducer },
        preloadedState: { auth: { user: userAccount } },
      })}
    >
      <MemoryRouter initialEntries={["/account/profile?tab=team"]}>
        <Routes>
          <Route path="/account/profile" element={<Profile />} />
        </Routes>
      </MemoryRouter>
    </Provider>,
  );
beforeEach(() => {
  cleanup();
  queryClient.clear();
  vi.clearAllMocks();
  mocks.fetchAccount.mockResolvedValue(userAccount);
  mocks.removeTeamMember.mockResolvedValue({ message: "Team member removed." });
  storeMocks.fetchMyProducts.mockResolvedValue([
    { id: 7, title: "Assigned event" },
  ]);
});

// Regression coverage for the team-management failures found in the review.
describe("My Teams review reproductions", () => {
  it("ignores an older response after the product filter changes", async () => {
    let resolveAll: (result: {
      members: ReturnType<typeof member>[];
      totalCount: number;
    }) => void = () => undefined;
    mocks.fetchTeamMembersPage.mockImplementation(({ productId }) =>
      productId
        ? Promise.resolve({
            members: [member("assigned-staff")],
            totalCount: 1,
          })
        : new Promise((resolve) => {
            resolveAll = resolve;
          }),
    );
    renderProfile();
    const filter = await screen.findByRole("combobox", {
      name: "Product access",
    });
    await userEvent.click(filter);
    await waitFor(() =>
      expect(
        screen.getByRole("option", { name: "Assigned event" }),
      ).toBeInTheDocument(),
    );
    await userEvent.click(
      await screen.findByRole("option", { name: "Assigned event" }),
    );
    expect(await screen.findByText("assigned-staff")).toBeInTheDocument();
    await act(async () =>
      resolveAll({ members: [member("unassigned-staff")], totalCount: 1 }),
    );
    expect(filter).toHaveTextContent("Assigned event");
    expect(screen.queryByText("unassigned-staff")).not.toBeInTheDocument();
    expect(screen.getByText("assigned-staff")).toBeInTheDocument();
  });
  it("removing the last member on page two refreshes the count and returns to page one", async () => {
    let removed = false;
    mocks.removeTeamMember.mockImplementation(async () => {
      removed = true;
      return {};
    });
    mocks.fetchTeamMembersPage.mockImplementation(({ page }) =>
      Promise.resolve({
        members:
          page === 1
            ? Array.from({ length: 20 }, (_, i) => member(`staff-${i}`))
            : [member("last-staff")],
        totalCount: removed ? 20 : 21,
      }),
    );
    renderProfile();
    await screen.findByText("staff-0");
    await userEvent.click(screen.getByRole("button", { name: "Go to page 2" }));
    await screen.findByText("last-staff");
    await userEvent.click(screen.getByRole("button", { name: "Remove" }));
    await waitFor(() =>
      expect(screen.queryByText("last-staff")).not.toBeInTheDocument(),
    );
    expect(await screen.findByText("staff-0")).toBeInTheDocument();
    expect(screen.getByText("20 team members")).toBeInTheDocument();
    expect(screen.queryByText("No team members yet")).not.toBeInTheDocument();
    expect(mocks.fetchTeamMembersPage).toHaveBeenCalledTimes(3);
  });
  it("owner setup still requires its own payments key", async () => {
    storeMocks.fetchMySavedTenantApiKey.mockResolvedValue({
      hasKey: false,
      tenantSlug: null,
    });
    render(
      <MemoryRouter
        initialEntries={["/account/store/tickets?code=assigned-ticket"]}
      >
        <Routes>
          <Route path="/account/store" element={<StoreSetupLayout />}>
            <Route
              path="tickets"
              element={<div>Assigned ticket scanner</div>}
            />
          </Route>
        </Routes>
      </MemoryRouter>,
    );
    expect(
      await screen.findByText(/Save your tenant API key once/),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Assigned ticket scanner"),
    ).not.toBeInTheDocument();
  });
});
