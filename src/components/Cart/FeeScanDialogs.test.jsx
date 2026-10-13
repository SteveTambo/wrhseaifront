import React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";
import StorePublicationPaymentDialog from "../StorePublicationPaymentDialog/StorePublicationPaymentDialog";
import AdvertisingPaymentDialog from "../../pages/Profile/Advertising/AdvertisingPaymentDialog";
import walletReducer from "../../redux/walletSlice";

const mocks = vi.hoisted(() => ({
  createPublication: vi.fn(),
  createAd: vi.fn(),
  wait: vi.fn(),
  walletPay: vi.fn(),
  resolve:
    /** @type {((payment: { signature: string, walletAddress: string, verification: { success: boolean } }) => void)|null} */ (
      null
    ),
}));
vi.mock("../../api/storeProfileApi", () => ({
  createStorePublicationFeeIntent: mocks.createPublication,
}));
vi.mock("../../api/advertisingApi", () => ({
  createAdvertisingFeeIntent: mocks.createAd,
}));
vi.mock("../../hooks/useIntentPayment", () => ({
  default: () => ({ loading: false, error: null, payIntent: mocks.walletPay }),
}));
vi.mock("qrcode", () => ({
  default: { toDataURL: vi.fn(async () => "data:image/png;base64,qr") },
}));
vi.mock("../../lib/checkoutScan", async (original) => ({
  ...(await original()),
  createScanCheckout: vi.fn(async () => ({
    checkout: {
      getPaymentIntent: vi.fn(async (id) => ({
        status: "created",
        total: id === "public-intent" ? 150 : 5,
        expiresAt: new Date(Date.now() + 60_000).toISOString(),
      })),
      solanaPayUrl: (/** @type {string} */ id) => `solana:${id}`,
      waitForSolanaPayment: mocks.wait,
    },
  })),
}));

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  mocks.resolve = null;
  mocks.createPublication.mockResolvedValue({ intentId: "public-intent" });
  mocks.createAd.mockResolvedValue({ intentId: "ad-intent" });
  mocks.wait.mockImplementation(
    () =>
      new Promise((resolve) => {
        mocks.resolve = resolve;
      }),
  );
});

describe.each([
  {
    name: "public store",
    amount: 150,
    intentId: "public-intent",
    retry: "Retry store update",
  },
  {
    name: "advertising",
    amount: 5,
    intentId: "ad-intent",
    retry: "Finish submission",
  },
])("$name scan dialog", ({ name, amount, intentId, retry }) => {
  it("offers a QR without a connected wallet and retries only the update after payment", async () => {
    const user = userEvent.setup();
    const onPaid = vi
      .fn()
      .mockRejectedValueOnce(new Error("Update unavailable"))
      .mockResolvedValue(undefined);
    render(
      <Provider store={configureStore({ reducer: { wallet: walletReducer } })}>
        {name === "public store" ? (
          <StorePublicationPaymentDialog
            open
            onPaid={onPaid}
            onClose={vi.fn()}
          />
        ) : (
          <AdvertisingPaymentDialog
            open
            submission={{ id: "draft-1", month: "2026-11" }}
            onPaid={onPaid}
            onClose={vi.fn()}
          />
        )}
      </Provider>,
    );
    await user.click(screen.getByRole("radio", { name: "Scan to pay" }));
    await user.click(screen.getByRole("button", { name: "Scan to pay" }));
    expect(
      await screen.findByAltText(`Scan to pay ${amount} USDC`),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "New QR code" })).toBeDisabled();
    await waitFor(() => expect(mocks.resolve).not.toBeNull());
    await act(async () => {
      mocks.resolve?.({
        signature: "phone-signature",
        walletAddress: "phone-wallet",
        verification: { success: true },
      });
    });
    await user.click(await screen.findByRole("button", { name: retry }));
    await waitFor(() => expect(onPaid).toHaveBeenCalledTimes(2));
    expect(onPaid).toHaveBeenCalledWith({
      intentId,
      txSignature: "phone-signature",
    });
    expect(mocks.walletPay).not.toHaveBeenCalled();
    expect(
      mocks.createPublication.mock.calls.length +
        mocks.createAd.mock.calls.length,
    ).toBe(1);
  });
});
