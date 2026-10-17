import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { Provider } from "react-redux";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { configureStore } from "@reduxjs/toolkit";
import authReducer from "../../redux/authSlice";

const mocks = vi.hoisted(() => ({
  fetchMyOrders: vi.fn(),
  fetchMyTickets: vi.fn(),
  fetchMerchantConversations: vi.fn(),
  getLastSeenOrdersAt: vi.fn(),
  getLastSeenMerchantActivity: vi.fn(),
  markMerchantActivitySeen: vi.fn(),
}));

vi.mock("../../api/storeApi", () => ({
  fetchMyOrders: mocks.fetchMyOrders,
  fetchMyTickets: mocks.fetchMyTickets,
}));
vi.mock("../../api/merchantMessageApi", () => ({
  fetchMerchantConversations: mocks.fetchMerchantConversations,
}));
vi.mock("../../lib/orderNotifications", () => ({
  getLastSeenOrdersAt: mocks.getLastSeenOrdersAt,
}));
vi.mock("../../lib/merchantNotifications", () => ({
  getLastSeenMerchantActivity: mocks.getLastSeenMerchantActivity,
  markMerchantActivitySeen: mocks.markMerchantActivitySeen,
}));
vi.mock("../../lib/routePrefetch", () => ({ prefetchRoute: vi.fn() }));

import MerchantSidebar from "./MerchantSidebar";

const SEEN = new Date("2026-10-01T00:00:00Z").getTime();
const before = "2026-09-30T00:00:00Z";
const after = "2026-10-02T00:00:00Z";

function renderSidebar() {
  const store = configureStore({
    reducer: { auth: authReducer },
    preloadedState: {
      auth: {
        user: { id: "merchant-1", username: "m", email: "m@example.com" },
      },
    },
  });
  // A fresh client per render so no test sees another's cached lists.
  const queryClient = new QueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <Provider store={store}>
        <MemoryRouter initialEntries={["/account/store/products"]}>
          <MerchantSidebar />
        </MemoryRouter>
      </Provider>
    </QueryClientProvider>,
  );
}

const link = (/** @type {string} */ name) =>
  screen.getByRole("link", { name: new RegExp(name) });

describe("MerchantSidebar badges", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getLastSeenOrdersAt.mockReturnValue(SEEN);
    mocks.getLastSeenMerchantActivity.mockReturnValue(SEEN);
    mocks.fetchMyOrders.mockResolvedValue({
      orders: [
        { status: "PLACED", createdAt: after },
        { status: "PLACED", createdAt: after },
        { status: "DELIVERED", createdAt: after },
        { status: "PLACED", createdAt: before },
      ],
    });
    mocks.fetchMyTickets.mockResolvedValue({
      tickets: [{ createdAt: after }, { createdAt: before }],
    });
    mocks.fetchMerchantConversations.mockResolvedValue({
      conversations: [{ unread: true }],
      unreadCount: 3,
    });
  });

  it("counts only new placed orders, new tickets and the server's unread total", async () => {
    renderSidebar();
    await waitFor(() =>
      expect(within(link("Orders")).getByText("2")).toBeInTheDocument(),
    );
    expect(within(link("Tickets")).getByText("1")).toBeInTheDocument();
    expect(within(link("Messages")).getByText("3")).toBeInTheDocument();
    expect(mocks.getLastSeenOrdersAt).toHaveBeenCalledWith("merchant-1");
  });

  it("falls back to unread conversations when the total is missing", async () => {
    mocks.fetchMerchantConversations.mockResolvedValue({
      conversations: [{ unread: true }, { unread: false }, { unread: true }],
    });
    renderSidebar();
    await waitFor(() =>
      expect(within(link("Messages")).getByText("2")).toBeInTheDocument(),
    );
  });

  it("shows no badges when the requests fail", async () => {
    mocks.fetchMyOrders.mockRejectedValue(new Error("offline"));
    mocks.fetchMyTickets.mockRejectedValue(new Error("offline"));
    mocks.fetchMerchantConversations.mockRejectedValue(new Error("offline"));
    const { container } = renderSidebar();
    await waitFor(() => expect(mocks.fetchMyOrders).toHaveBeenCalled());
    await Promise.resolve();
    expect(container.querySelector(".merchantSidebarBadge")).toBeNull();
  });

  it("clears a badge and records the visit when its section is opened", async () => {
    const user = userEvent.setup();
    renderSidebar();
    await waitFor(() =>
      expect(within(link("Tickets")).getByText("1")).toBeInTheDocument(),
    );
    await user.click(link("Tickets"));
    expect(mocks.markMerchantActivitySeen).toHaveBeenCalledWith(
      "tickets",
      "merchant-1",
    );
    expect(within(link("Tickets")).queryByText("1")).toBeNull();
  });

  it("collapses and expands the navigation", async () => {
    const user = userEvent.setup();
    renderSidebar();
    const toggle = screen.getByRole("button", {
      name: "Collapse merchant navigation",
    });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    await user.click(toggle);
    expect(
      screen.getByRole("button", { name: "Expand merchant navigation" }),
    ).toHaveAttribute("aria-expanded", "false");
  });

  it("shows AI Agents as a direct workspace destination", () => {
    renderSidebar();
    expect(link("AI Agents")).toHaveAttribute("href", "/account/store/agents");
  });
});
