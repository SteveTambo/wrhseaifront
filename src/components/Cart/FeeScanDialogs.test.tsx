import React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";
import StorePublicationPaymentDialog from "../StorePublicationPaymentDialog/StorePublicationPaymentDialog";
import AdvertisingPaymentDialog from "../../pages/Profile/Advertising/AdvertisingPaymentDialog";
import walletReducer, { setWalletAddress } from "../../redux/walletSlice";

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
    expect(screen.getByRole("button", { name: "New QR code" })).toBeEnabled();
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

// The API keeps one active fee intent per store or draft, and a phone cannot
// build a transaction that a wallet attempt already built.
describe.each([
  {
    name: "public store",
    walletPay: "Pay with USDC",
    amount: 150,
    intentId: "public-intent",
    retry: "Retry store update",
    replaceAt: 1,
  },
  {
    name: "advertising",
    walletPay: "Pay 5.88 USDC",
    amount: 5,
    intentId: "ad-intent",
    retry: "Finish submission",
    replaceAt: 2,
  },
])(
  "$name one active intent",
  ({ name, walletPay, amount, intentId, retry, replaceAt }) => {
    const create = () =>
      name === "public store" ? mocks.createPublication : mocks.createAd;
    const renderDialog = (onPaid = vi.fn().mockResolvedValue(undefined)) => {
      const store = configureStore({ reducer: { wallet: walletReducer } });
      store.dispatch(setWalletAddress("wallet-1"));
      render(
        <Provider store={store}>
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
      return onPaid;
    };

    it("replaces the intent a cancelled wallet approval used before showing a QR", async () => {
      const user = userEvent.setup();
      mocks.walletPay.mockResolvedValue(false);
      create().mockResolvedValueOnce({ intentId: "wallet-intent" });
      renderDialog();
      await user.click(screen.getByRole("button", { name: walletPay }));
      await waitFor(() => expect(mocks.walletPay).toHaveBeenCalledTimes(1));

      await user.click(screen.getByRole("radio", { name: "Scan to pay" }));
      await user.click(screen.getByRole("button", { name: "Scan to pay" }));

      expect(
        await screen.findByAltText(`Scan to pay ${amount} USDC`),
      ).toBeVisible();
      expect(create()).toHaveBeenCalledTimes(2);
      expect(create().mock.calls[1][replaceAt]).toBe("wallet-intent");
      expect(create().mock.calls[0][replaceAt] ?? null).toBeNull();
    });

    it("finishes a payment the API reports as already made instead of showing a QR", async () => {
      const user = userEvent.setup();
      create().mockResolvedValueOnce({
        intentId: "paid-intent",
        alreadyPaid: true,
      });
      const onPaid = renderDialog();

      await user.click(screen.getByRole("radio", { name: "Scan to pay" }));
      await user.click(screen.getByRole("button", { name: "Scan to pay" }));
      await user.click(await screen.findByRole("button", { name: retry }));

      await waitFor(() =>
        expect(onPaid).toHaveBeenCalledWith({ intentId: "paid-intent" }),
      );
      expect(screen.queryByAltText(`Scan to pay ${amount} USDC`)).toBeNull();
      expect(mocks.walletPay).not.toHaveBeenCalled();
      expect(intentId).toBeTruthy();
    });
  },
);

describe.each([
  {
    name: "public store",
    oldIntentId: "old-public-intent",
    create: () => mocks.createPublication,
    replaceAt: 1,
  },
  {
    name: "advertising",
    oldIntentId: "old-ad-intent",
    create: () => mocks.createAd,
    replaceAt: 2,
  },
])("$name expired QR", ({ name, oldIntentId, create, replaceAt }) => {
  it("replaces the old intent only after the scan is safe to release", async () => {
    const user = userEvent.setup();
    mocks.expired = true;
    mocks.canReplace.mockResolvedValue(true);
    create()
      .mockResolvedValueOnce({ intentId: oldIntentId })
      .mockResolvedValueOnce({ intentId: `new-${oldIntentId}` });
    render(
      <Provider store={configureStore({ reducer: { wallet: walletReducer } })}>
        {name === "public store" ? (
          <StorePublicationPaymentDialog
            open
            onPaid={vi.fn().mockResolvedValue(undefined)}
            onClose={vi.fn()}
          />
        ) : (
          <AdvertisingPaymentDialog
            open
            submission={{ id: "draft-1", month: "2026-11" }}
            onPaid={vi.fn().mockResolvedValue(undefined)}
            onClose={vi.fn()}
          />
        )}
      </Provider>,
    );

    await user.click(screen.getByRole("radio", { name: "Scan to pay" }));
    await user.click(screen.getByRole("button", { name: "Scan to pay" }));
    expect(await screen.findByText("This QR code has expired.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "New QR code" }));

    await waitFor(() => expect(create()).toHaveBeenCalledTimes(2));
    expect(create().mock.calls[1][replaceAt]).toBe(oldIntentId);
    expect(screen.getByText("This QR code has expired.")).toBeVisible();
  });
});
