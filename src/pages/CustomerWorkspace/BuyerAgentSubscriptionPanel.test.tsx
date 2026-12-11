import React from "react";
import { configureStore } from "@reduxjs/toolkit";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  fetchSubscription: vi.fn(),
  createIntent: vi.fn(),
  activate: vi.fn(),
  paymentOptions: null as null | {
    onPaid: (paid: { intentId?: string | null }) => Promise<void>;
  },
}));

vi.mock("../../api/buyerAgentApi", () => ({
  fetchBuyerAgentSubscription: mocks.fetchSubscription,
  createBuyerAgentSubscriptionIntent: mocks.createIntent,
  activateBuyerAgentSubscription: mocks.activate,
}));
vi.mock("../../hooks/payment/useFeePayment", () => ({
  default: (options: (typeof mocks)["paymentOptions"]) => {
    mocks.paymentOptions = options;
    return {
      step: "PAY",
      paymentMode: "wallet",
      setPaymentMode: vi.fn(),
      scanFlow: {
        scan: null,
        scanWaiting: false,
        loading: false,
        error: null,
        resumeScan: vi.fn(),
      },
      error: null,
      busy: false,
      paidFee: null,
      close: vi.fn(),
      newCode: vi.fn(),
      cancelScanPayment: vi.fn(),
      retryUpdate: vi.fn(),
      paymentFlow: { error: null },
      processing: null,
      pay: vi.fn(),
    };
  },
}));

import BuyerAgentSubscriptionPanel from "./BuyerAgentSubscriptionPanel";
import authReducer from "../../redux/authSlice";

type TestSubscription = {
  tier: "FREE" | "PRO";
  proUntil: string | null;
  pendingIntentId: string | null;
  monthlyPriceUsdc: number;
  periodDays: number;
};

const subscription: TestSubscription = {
  tier: "FREE" as const,
  proUntil: null,
  pendingIntentId: null,
  monthlyPriceUsdc: 5,
  periodDays: 30,
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchSubscription.mockResolvedValue({
    ...subscription,
    tier: "PRO",
    proUntil: "2030-01-01T00:00:00.000Z",
  });
});

function renderPanel(
  onSubscriptionChange: (subscription: TestSubscription) => void,
) {
  const store = configureStore({ reducer: { auth: authReducer } });
  return render(
    <Provider store={store}>
      <BuyerAgentSubscriptionPanel
        subscription={subscription}
        onSubscriptionChange={onSubscriptionChange}
      />
    </Provider>,
  );
}

describe("BuyerAgentSubscriptionPanel", () => {
  it("shows buyer Free status and opens a separate buyer Pro checkout", async () => {
    const user = userEvent.setup();
    renderPanel(vi.fn());

    expect(screen.getByText("Free plan")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Upgrade to Pro" }));
    expect(
      screen.getByText("WRHSE AI agents Pro · 30 days"),
    ).toBeInTheDocument();
  });

  it("activates and refreshes only the buyer subscription after payment", async () => {
    const onSubscriptionChange = vi.fn();
    renderPanel(onSubscriptionChange);

    await mocks.paymentOptions?.onPaid({ intentId: "buyer-intent" });

    expect(mocks.activate).toHaveBeenCalledWith("buyer-intent");
    expect(mocks.fetchSubscription).toHaveBeenCalledOnce();
    expect(onSubscriptionChange).toHaveBeenCalledWith(
      expect.objectContaining({ tier: "PRO" }),
    );
  });
});
