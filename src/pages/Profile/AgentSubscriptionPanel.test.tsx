import React from "react";
import { configureStore } from "@reduxjs/toolkit";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AgentSubscriptionPanel from "./AgentSubscriptionPanel";
import walletReducer, { setWalletAddress } from "../../redux/walletSlice";

const mocks = vi.hoisted(() => ({
  fetchSubscription: vi.fn(),
  fetchReceipts: vi.fn(),
  activate: vi.fn(),
  downloadReceipt: vi.fn(),
  paymentOptions: null as null | {
    onPaid: (paid: { intentId?: string | null }) => Promise<void>;
    onClose: () => void;
  },
}));

vi.mock("../../api/merchantAgentApi", () => ({
  fetchMerchantAgentSubscription: mocks.fetchSubscription,
  fetchMerchantAgentProReceipts: mocks.fetchReceipts,
  createMerchantAgentProIntent: vi.fn(),
  activateMerchantAgentPro: mocks.activate,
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
vi.mock("../../hooks/payment/useFeePayment", () => ({
  default: (options: (typeof mocks)["paymentOptions"]) => {
    mocks.paymentOptions = options;
    return {
      step: "PAY",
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
      close: () => options?.onClose(),
      newCode: vi.fn(),
      cancelScanPayment: vi.fn(),
      retryUpdate: vi.fn(),
      paymentMode: "USDC",
      setPaymentMode: vi.fn(),
      paymentFlow: { error: null },
      processing: null,
      pay: vi.fn(),
    };
  },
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
  mocks.fetchReceipts.mockResolvedValue([]);
  mocks.activate.mockResolvedValue(undefined);
  mocks.paymentOptions = null;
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

  it("lists payment details and downloads the selected payment receipt", async () => {
    const user = userEvent.setup();
    const receipt = {
      intentId: "intent-9",
      paidAt: "2026-10-27T10:00:00.000Z",
      proUntil: "2026-11-26T10:00:00.000Z",
      paymentMethod: "USDC",
      walletAddress: "Wallet111",
      txSignature: "sig-1",
      netAmount: 5,
      vatAmount: 0.8,
      transactionFee: 0.08,
      total: 5.88,
    };
    mocks.fetchSubscription.mockResolvedValue(
      subscription({
        tier: "PRO",
        proUntil: "2026-11-26T10:00:00.000Z",
        hasReceipt: true,
      }),
    );
    mocks.fetchReceipts.mockResolvedValue([receipt]);
    renderPanel();

    await user.click(
      await screen.findByRole("button", {
        name: /Download receipt for/,
      }),
    );

    await waitFor(() =>
      expect(mocks.downloadReceipt).toHaveBeenCalledWith(receipt),
    );
    expect(screen.getByText("5.88 USDC")).toBeInTheDocument();
    expect(screen.getByText(/5\.00 USDC net/)).toBeInTheDocument();
  });

  it("shows an empty state without receipts, and reports download failures", async () => {
    mocks.fetchSubscription.mockResolvedValue(subscription());
    const view = renderPanel();
    await screen.findByRole("button", { name: "Upgrade to Pro" });
    expect(
      await screen.findByText(
        "Subscription payment receipts will appear here.",
      ),
    ).toBeInTheDocument();
    view.unmount();

    const user = userEvent.setup();
    const receipt = {
      intentId: "intent-10",
      paidAt: "2026-10-27T10:00:00.000Z",
      paymentMethod: "USDC",
      walletAddress: null,
      txSignature: null,
      netAmount: 5,
      vatAmount: 0.8,
      transactionFee: 0.08,
      total: 5.88,
    };
    mocks.fetchSubscription.mockResolvedValue(
      subscription({ hasReceipt: true }),
    );
    mocks.fetchReceipts.mockResolvedValue([receipt]);
    mocks.downloadReceipt.mockRejectedValue(new Error("no pdf"));
    renderPanel();
    await user.click(
      await screen.findByRole("button", {
        name: /Download receipt for/,
      }),
    );
    expect(
      await screen.findByText(
        "Could not create the receipt. Please try again.",
      ),
    ).toBeInTheDocument();
  });

  it("reloads receipt history after a Pro payment is activated", async () => {
    mocks.fetchSubscription.mockResolvedValue(subscription());
    const receipt = {
      intentId: "intent-paid",
      paidAt: "2026-10-27T10:00:00.000Z",
      paymentMethod: "USDC",
      walletAddress: null,
      txSignature: null,
      netAmount: 5,
      vatAmount: 0.8,
      transactionFee: 0.08,
      total: 5.88,
    };
    mocks.fetchReceipts
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([receipt]);
    const user = userEvent.setup();
    renderPanel();
    await user.click(
      await screen.findByRole("button", { name: "Upgrade to Pro" }),
    );

    await act(async () => {
      await mocks.paymentOptions?.onPaid({ intentId: "intent-paid" });
    });

    await waitFor(() => expect(mocks.fetchReceipts).toHaveBeenCalledTimes(2));
    expect(mocks.activate).toHaveBeenCalledWith("intent-paid");
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(await screen.findByText("5.88 USDC")).toBeInTheDocument();
  });
});
