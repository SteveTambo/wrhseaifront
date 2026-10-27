import React from "react";
import { configureStore } from "@reduxjs/toolkit";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AgentSubscriptionPanel from "./AgentSubscriptionPanel";
import walletReducer, { setWalletAddress } from "../../redux/walletSlice";

const mocks = vi.hoisted(() => ({
  fetchSubscription: vi.fn(),
  downloadReceipt: vi.fn(),
}));

vi.mock("../../api/merchantAgentApi", () => ({
  fetchMerchantAgentSubscription: mocks.fetchSubscription,
  createMerchantAgentProIntent: vi.fn(),
  activateMerchantAgentPro: vi.fn(),
}));
vi.mock("../../lib/agentProReceipt", () => ({
  downloadAgentProReceipt: mocks.downloadReceipt,
}));
vi.mock("../../hooks/payment/useIntentPayment", () => ({
  default: () => ({
    loading: false,
    error: null,
    payIntent: vi.fn(),
    recovered: null,
    staleIntent: null,
  }),
}));

const subscription = (overrides = {}) => ({
  tier: "FREE",
  proUntil: null,
  pendingIntentId: null,
  monthlyPriceUsdc: 5,
  periodDays: 30,
  hasReceipt: false,
  ...overrides,
});

const renderPanel = () => {
  const store = configureStore({ reducer: { wallet: walletReducer } });
  store.dispatch(setWalletAddress("wallet-1"));
  return render(
    <Provider store={store}>
      <AgentSubscriptionPanel />
    </Provider>,
  );
};

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  mocks.downloadReceipt.mockResolvedValue(undefined);
});

describe("AgentSubscriptionPanel", () => {
  it("prices Pro at 5 USDC plus VAT and the transaction fee: 5.88 to pay", async () => {
    const user = userEvent.setup();
    mocks.fetchSubscription.mockResolvedValue(subscription());
    renderPanel();

    await user.click(
      await screen.findByRole("button", { name: "Upgrade to Pro" }),
    );

    expect(await screen.findByText("VAT (16%)")).toBeInTheDocument();
    expect(screen.getByText("Total to pay").nextSibling).toHaveTextContent(
      "5.88 USDC",
    );
  });

  it("downloads the last Pro payment's receipt from the plan card", async () => {
    const user = userEvent.setup();
    mocks.fetchSubscription.mockResolvedValue(
      subscription({
        tier: "PRO",
        proUntil: "2026-11-26T10:00:00.000Z",
        hasReceipt: true,
      }),
    );
    renderPanel();

    await user.click(
      await screen.findByRole("button", { name: "Download receipt" }),
    );

    await waitFor(() => expect(mocks.downloadReceipt).toHaveBeenCalledTimes(1));
  });

  it("offers no receipt before any Pro payment, and says when one fails", async () => {
    mocks.fetchSubscription.mockResolvedValue(subscription());
    const view = renderPanel();
    await screen.findByRole("button", { name: "Upgrade to Pro" });
    expect(
      screen.queryByRole("button", { name: "Download receipt" }),
    ).toBeNull();
    view.unmount();

    const user = userEvent.setup();
    mocks.fetchSubscription.mockResolvedValue(
      subscription({ hasReceipt: true }),
    );
    mocks.downloadReceipt.mockRejectedValue(new Error("no pdf"));
    renderPanel();
    await user.click(
      await screen.findByRole("button", { name: "Download receipt" }),
    );
    expect(
      await screen.findByText(
        "Could not create the receipt. Please try again.",
      ),
    ).toBeInTheDocument();
  });
});
