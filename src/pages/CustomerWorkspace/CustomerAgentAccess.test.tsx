import React from "react";
import { configureStore } from "@reduxjs/toolkit";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import walletReducer from "../../redux/walletSlice";

const api = vi.hoisted(() => ({
  createBuyerAgentKey: vi.fn(),
  fetchBuyerAgentKeys: vi.fn(),
  fetchBuyerAgentSubscription: vi.fn(),
}));

vi.mock("../../api/buyerAgentApi", () => api);

import CustomerAgentAccess from "./CustomerAgentAccess";

function renderAccess() {
  const store = configureStore({ reducer: { wallet: walletReducer } });
  return render(
    <Provider store={store}>
      <CustomerAgentAccess />
    </Provider>,
  );
}

describe("CustomerAgentAccess", () => {
  beforeEach(() => {
    api.fetchBuyerAgentKeys.mockResolvedValue([]);
    api.fetchBuyerAgentSubscription.mockResolvedValue({
      tier: "FREE",
      proUntil: null,
      pendingIntentId: null,
      monthlyPriceUsdc: 5,
      periodDays: 30,
    });
  });

  it("shows the account's Free badge", async () => {
    const { container } = renderAccess();

    expect(container.querySelector(".customerAgentAccessPage")).toHaveClass(
      "merchantAgentPage",
    );
    expect(
      await screen.findByLabelText("Subscription tier: Free"),
    ).toHaveTextContent("Free plan");
  });

  it("shows the account's Pro badge", async () => {
    api.fetchBuyerAgentSubscription.mockResolvedValue({
      tier: "PRO",
      proUntil: "2030-01-01T00:00:00.000Z",
      pendingIntentId: null,
      monthlyPriceUsdc: 5,
      periodDays: 30,
    });
    renderAccess();

    await waitFor(() =>
      expect(screen.getByLabelText("Subscription tier: Pro")).toHaveTextContent(
        "Pro plan",
      ),
    );
  });

  it("shows skeletons while integrations and the subscription load", () => {
    api.fetchBuyerAgentKeys.mockReturnValue(new Promise<never>(() => {}));
    api.fetchBuyerAgentSubscription.mockReturnValue(
      new Promise<never>(() => {}),
    );
    const { container } = renderAccess();

    expect(
      container.querySelectorAll(".merchantAgentKeyCard .MuiSkeleton-root"),
    ).toHaveLength(6);
    expect(container.querySelector(".subscriptionPlanSkeleton")).toBeTruthy();
  });

  it("offers buyer scopes and creates buyer keys separately from merchant tools", async () => {
    api.createBuyerAgentKey.mockResolvedValue({
      id: "buyer-key",
      kind: "BUYER",
      name: "Shopping assistant",
      keyPrefix: "wrhse_agent_buyer",
      scopes: ["checkout:purchase"],
      createdAt: new Date().toISOString(),
      lastUsedAt: null,
      revokedAt: null,
      key: "wrhse_agent_buyer_secret",
    });
    const user = userEvent.setup();
    renderAccess();

    expect(await screen.findByLabelText(/Allow agent purchases/)).toBeChecked();
    expect(
      screen.getByLabelText(/Read wishlist and price trends/),
    ).not.toBeChecked();
    expect(screen.getByLabelText(/Track wishlist prices/)).not.toBeChecked();
    expect(screen.queryByLabelText(/Read store data/)).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText(/Read orders and tickets/),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("MCP connection")).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "AI agent instructions" }),
    ).toHaveAttribute("href", "/account/customer/docs");

    await user.type(
      screen.getByRole("textbox", { name: "Integration name" }),
      "Shopping assistant",
    );
    await user.type(
      screen.getByLabelText("Confirm with your current password"),
      "correct horse",
    );
    await user.click(screen.getByRole("button", { name: "Create agent key" }));

    await waitFor(() =>
      expect(api.createBuyerAgentKey).toHaveBeenCalledWith({
        name: "Shopping assistant",
        scopes: ["checkout:purchase"],
        currentPassword: "correct horse",
      }),
    );
  });
});
