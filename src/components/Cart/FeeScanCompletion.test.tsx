import React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";
import StorePublicationPaymentDialog from "../StorePublicationPaymentDialog/StorePublicationPaymentDialog";
import walletReducer from "../../redux/walletSlice";

const mocks = vi.hoisted(() => ({
  createPublication: vi.fn(),
  createAd: vi.fn(),
  wait: vi.fn(),
  walletPay: vi.fn(),
  canReplace: vi.fn(),
  expired: false,
  resolve: null as
    | ((payment: {
        signature: string;
        walletAddress: string;
        verification: { success: boolean };
      }) => void)
    | null,
}));
vi.mock("../../api/storeProfileApi", () => ({
  createStorePublicationFeeIntent: mocks.createPublication,
}));
vi.mock("../../api/advertisingApi", () => ({
  createAdvertisingFeeIntent: mocks.createAd,
}));
vi.mock("../../hooks/payment/useIntentPayment", () => ({
  default: () => ({
    loading: false,
    error: null,
    payIntent: mocks.walletPay,
    staleIntent: null,
    recovered: null,
  }),
}));
vi.mock("qrcode", () => ({
  default: { toDataURL: vi.fn(async () => "data:image/png;base64,qr") },
}));
vi.mock("../../lib/checkoutScan", async (original) => ({
  ...(await original()),
  canReplaceCheckoutScan: mocks.canReplace,
  createScanCheckout: vi.fn(async () => ({
    checkout: {
      getPaymentIntent: vi.fn(async (id: string) => ({
        status: "created",
        total: id === "public-intent" ? 150 : 5,
        expiresAt: new Date(
          Date.now() + (mocks.expired ? -60_000 : 60_000),
        ).toISOString(),
      })),
      solanaPayUrl: (id: string) => `solana:${id}`,
      waitForSolanaPayment: mocks.wait,
    },
  })),
}));

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  mocks.resolve = null;
  mocks.expired = false;
  mocks.canReplace.mockReset();
  mocks.createPublication.mockResolvedValue({ intentId: "public-intent" });
  mocks.createAd.mockResolvedValue({ intentId: "ad-intent" });
  mocks.wait.mockImplementation(
    () =>
      new Promise((resolve) => {
        mocks.resolve = resolve;
      }),
  );
});

// Regression: after a QR payment, a "Payment confirmed" screen with Retry and
// Close flashed up while the fee was applied, before the success screen. It
// must be the payment progress and then success, as for a wallet payment.
describe("fee QR payment completion", () => {
  it("shows progress, then success, with no interim screen", async () => {
    const user = userEvent.setup();
    let applied: () => void = () => {};
    const onPaid = vi.fn(
      () => new Promise<void>((resolve) => (applied = resolve)),
    );
    render(
      <Provider store={configureStore({ reducer: { wallet: walletReducer } })}>
        <StorePublicationPaymentDialog open onPaid={onPaid} onClose={vi.fn()} />
      </Provider>,
    );
    await user.click(screen.getByRole("radio", { name: "Scan to pay" }));
    await user.click(screen.getByRole("button", { name: "Scan to pay" }));
    await waitFor(() => expect(mocks.resolve).not.toBeNull());
    await act(async () => {
      mocks.resolve?.({
        signature: "phone-signature",
        walletAddress: "phone-wallet",
        verification: { success: true },
      });
    });
    await waitFor(() => expect(onPaid).toHaveBeenCalledOnce());
    // Still applying: the payment progress, not a "Payment confirmed" step.
    expect(screen.getByText("Verifying your payment")).toBeInTheDocument();
    expect(screen.queryByText("Payment confirmed")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Retry store update" }),
    ).toBeNull();
    await act(async () => applied());
    expect(await screen.findByText(/Payment Successful/i)).toBeInTheDocument();
  });
});
