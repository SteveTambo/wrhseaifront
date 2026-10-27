import React, { type ComponentProps } from "react";
import { configureStore } from "@reduxjs/toolkit";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdvertisingPaymentDialog from "./AdvertisingPaymentDialog";
import walletReducer, { setWalletAddress } from "../../../redux/walletSlice";

const mocks = vi.hoisted(() => ({
  createIntent: vi.fn(),
  payIntent: vi.fn(),
  recovered: null as { intentId: string; txSignature: string } | null,
  staleIntent: null as string | null,
}));

vi.mock("../../../api/advertisingApi", () => ({
  createAdvertisingFeeIntent: mocks.createIntent,
}));
vi.mock("../../../hooks/payment/useIntentPayment", () => ({
  default: () => ({
    loading: false,
    error: null,
    payIntent: mocks.payIntent,
    recovered: mocks.recovered,
    staleIntent: mocks.staleIntent,
  }),
}));

type DialogProps = ComponentProps<typeof AdvertisingPaymentDialog>;

const renderDialog = (props: Partial<DialogProps> = {}) => {
  const handlers: Omit<DialogProps, "open"> = {
    submission: { id: "draft-1", month: "2026-11" },
    onClose: vi.fn(),
    onPaid: vi.fn().mockResolvedValue(undefined),
    ...props,
  };
  const store = configureStore({ reducer: { wallet: walletReducer } });
  store.dispatch(setWalletAddress("wallet-1"));
  const ui = (nextProps: Partial<DialogProps> = {}) => (
    <Provider store={store}>
      <AdvertisingPaymentDialog open {...handlers} {...nextProps} />
    </Provider>
  );
  const view = render(ui());
  return {
    ...handlers,
    ...view,
    rerender: (nextProps: Partial<DialogProps> = {}) =>
      view.rerender(ui(nextProps)),
  };
};

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  mocks.recovered = null;
  mocks.staleIntent = null;
  mocks.createIntent.mockResolvedValue({ intentId: "ad-intent-1" });
  mocks.payIntent.mockResolvedValue({
    success: true,
    signature: "ad-signature-1234567890",
  });
});

describe("AdvertisingPaymentDialog payment state", () => {
  it("keeps a dismissed wallet prompt on checkout without an error", async () => {
    const user = userEvent.setup();
    mocks.payIntent.mockResolvedValue({ success: false });
    const { onPaid } = renderDialog();

    await user.click(screen.getByRole("button", { name: "Pay 5.88 USDC" }));

    await waitFor(() => expect(mocks.payIntent).toHaveBeenCalledTimes(1));
    expect(onPaid).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Pay 5.88 USDC" })).toBeEnabled();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("ignores close while the wallet is processing", async () => {
    const user = userEvent.setup();
    let approve: (value: unknown) => void = () => {};
    mocks.payIntent.mockReturnValue(
      new Promise((resolve) => {
        approve = resolve;
      }),
    );
    const { onClose } = renderDialog();

    await user.click(screen.getByRole("button", { name: "Pay 5.88 USDC" }));
    expect(await screen.findByText("Approve in your wallet")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).not.toHaveBeenCalled();

    approve({ success: false });
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Pay 5.88 USDC" }),
      ).toBeEnabled(),
    );
  });

  it("starts a fresh idempotency key after a stale intent response", async () => {
    const user = userEvent.setup();
    mocks.createIntent
      .mockRejectedValueOnce(new Error("intent is stale"))
      .mockResolvedValueOnce({ intentId: "ad-intent-2" });
    const { rerender } = renderDialog();

    await user.click(screen.getByRole("button", { name: "Pay 5.88 USDC" }));
    expect(
      await screen.findByText(/Could not start the payment/i),
    ).toBeVisible();
    mocks.staleIntent = "ad-intent-1";
    rerender();
    await user.click(screen.getByRole("button", { name: "Pay 5.88 USDC" }));

    await waitFor(() => expect(mocks.payIntent).toHaveBeenCalledTimes(1));
    expect(mocks.createIntent.mock.calls[1][1]).not.toBe(
      mocks.createIntent.mock.calls[0][1],
    );
  });

  it("moves a recovered payment directly to the submission retry", async () => {
    const fee = { intentId: "recovered-ad", txSignature: "signature" };
    mocks.recovered = fee;
    renderDialog();

    expect(
      await screen.findByRole("button", { name: "Finish submission" }),
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: "Pay 5.88 USDC" })).toBeNull();
    expect(
      JSON.parse(
        sessionStorage.getItem(
          "wrhse.paid-publication-fee.advertising::draft-1",
        ) ?? "null",
      ),
    ).toEqual(fee);
  });

  it("loads the next draft's held payment when the open dialog changes owner", async () => {
    const user = userEvent.setup();
    const draftOneFee = { intentId: "draft-one", txSignature: "sig-one" };
    const draftTwoFee = { intentId: "draft-two", txSignature: "sig-two" };
    sessionStorage.setItem(
      "wrhse.paid-publication-fee.advertising::draft-1",
      JSON.stringify(draftOneFee),
    );
    sessionStorage.setItem(
      "wrhse.paid-publication-fee.advertising::draft-2",
      JSON.stringify(draftTwoFee),
    );
    const { onPaid, rerender } = renderDialog();

    expect(
      await screen.findByRole("button", { name: "Finish submission" }),
    ).toBeVisible();
    rerender({ submission: { id: "draft-2", month: "2026-12" } });

    await user.click(
      await screen.findByRole("button", { name: "Finish submission" }),
    );
    await waitFor(() => expect(onPaid).toHaveBeenCalledWith(draftTwoFee));
    expect(
      sessionStorage.getItem("wrhse.paid-publication-fee.advertising::draft-1"),
    ).not.toBeNull();
  });
});
