import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import userEvent from "@testing-library/user-event";
import StorePublicationPaymentDialog from "./StorePublicationPaymentDialog";
import walletReducer, { setWalletAddress } from "../../redux/walletSlice";

const mocks = vi.hoisted(() => ({
  createStorePublicationFeeIntent: vi.fn(),
  payIntent: vi.fn(),
  buildReceiptPdf: vi.fn(),
  savePdf: vi.fn(),
  recovered: /** @type {{ intentId: string, txSignature: string }|null} */ (
    null
  ),
  staleIntent: /** @type {string|null} */ (null),
}));

// A rate makes $HBX selectable, as in production.
vi.mock("../../config", async (importOriginal) => {
  const actual = /** @type {{ config: object }} */ (await importOriginal());
  return { config: { ...actual.config, usdcToHbxRate: "10" } };
});

vi.mock("../../api/storeProfileApi", () => ({
  createStorePublicationFeeIntent: mocks.createStorePublicationFeeIntent,
}));

vi.mock("../../hooks/useIntentPayment", () => ({
  default: () => ({
    loading: false,
    error: null,
    payIntent: mocks.payIntent,
    recovered: mocks.recovered,
    staleIntent: mocks.staleIntent,
  }),
}));

vi.mock("../../lib/orderPdf", () => ({
  buildReceiptPdf: mocks.buildReceiptPdf,
}));
vi.mock("../../lib/savePdf", () => ({ savePdf: mocks.savePdf }));

const renderWithRerender = () => {
  const store = configureStore({ reducer: { wallet: walletReducer } });
  store.dispatch(setWalletAddress("wallet-1"));
  const ui = () => (
    <Provider store={store}>
      <StorePublicationPaymentDialog
        open
        onClose={vi.fn()}
        onPaid={vi.fn().mockResolvedValue(undefined)}
      />
    </Provider>
  );
  const view = render(ui());
  return { rerender: () => view.rerender(ui()) };
};

const renderDialog = (props = {}) => {
  const handlers = {
    onClose: vi.fn(),
    onPaid: vi.fn().mockResolvedValue(undefined),
    ...props,
  };
  const store = configureStore({ reducer: { wallet: walletReducer } });
  store.dispatch(setWalletAddress("wallet-1"));
  render(
    <Provider store={store}>
      <StorePublicationPaymentDialog open {...handlers} />
    </Provider>,
  );
  return handlers;
};

beforeEach(() => {
  vi.clearAllMocks();
  sessionStorage.clear();
  mocks.recovered = null;
  mocks.staleIntent = null;
  mocks.createStorePublicationFeeIntent.mockResolvedValue({
    intentId: "intent-1",
  });
  mocks.payIntent.mockResolvedValue({
    success: true,
    signature: "sig-1234567890abcdefXYZ",
  });
});

describe("StorePublicationPaymentDialog", () => {
  it("labels the payment action with the selected currency", async () => {
    const user = userEvent.setup();
    render(
      <Provider store={configureStore({ reducer: { wallet: walletReducer } })}>
        <StorePublicationPaymentDialog
          open
          onClose={vi.fn()}
          onPaid={vi.fn()}
        />
      </Provider>,
    );

    expect(
      screen.getByRole("button", { name: "Pay with USDC" }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("combobox", { name: /pay with/i }));
    const hbxOption = screen.queryByRole("option", { name: "$HBX" });

    if (!hbxOption) {
      expect(screen.getByRole("option", { name: "USDC" })).toBeInTheDocument();
      return;
    }

    await user.click(hbxOption);

    expect(
      screen.getByRole("button", { name: "Pay with $HBX" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Pay with USDC" }),
    ).not.toBeInTheDocument();
  });

  it("warns against paying again when the store update fails after payment", async () => {
    const user = userEvent.setup();
    mocks.createStorePublicationFeeIntent.mockResolvedValue({
      intentId: "intent-1",
    });
    mocks.payIntent.mockResolvedValue({ success: true, signature: "sig-123" });
    const onPaid = vi.fn().mockRejectedValue({
      response: { data: { message: "Renewal failed." } },
    });
    render(
      <Provider store={configureStore({ reducer: { wallet: walletReducer } })}>
        <StorePublicationPaymentDialog open onClose={vi.fn()} onPaid={onPaid} />
      </Provider>,
    );

    await user.click(screen.getByRole("button", { name: "Pay with USDC" }));

    expect(
      await screen.findByText(
        /payment is confirmed.*not be asked to pay again.*sig-123/,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Please try again/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Pay with USDC" }),
    ).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Retry store update" }),
    );
    await waitFor(() => expect(onPaid).toHaveBeenCalledTimes(2));
    expect(mocks.payIntent).toHaveBeenCalledTimes(1);
  });

  it("pays the annual fee, reports it and shows the confirmed transaction", async () => {
    const user = userEvent.setup();
    const { onPaid } = renderDialog();

    await user.click(screen.getByRole("button", { name: "Pay with USDC" }));

    expect(await screen.findByText("Payment Successful!")).toBeInTheDocument();
    expect(mocks.payIntent).toHaveBeenCalledWith({
      intentId: "intent-1",
      walletAddress: "wallet-1",
      paymentMethod: "USDC",
    });
    expect(onPaid).toHaveBeenCalledWith({
      intentId: "intent-1",
      txSignature: "sig-1234567890abcdefXYZ",
    });
    expect(
      screen.getByText(/150 USDC annual fee was confirmed/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /sig-1234567890ab/ }),
    ).toHaveAttribute(
      "href",
      expect.stringContaining("sig-1234567890abcdefXYZ"),
    );
  });

  it("shows the HBX price and pays in HBX when chosen", async () => {
    const user = userEvent.setup();
    renderDialog();

    await user.click(screen.getByRole("combobox", { name: /pay with/i }));
    await user.click(screen.getByRole("option", { name: "$HBX" }));

    expect(screen.getByText("1500.000000 HBX")).toBeInTheDocument();
    expect(screen.getByText("USDC equivalent: 150 USDC")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Pay with $HBX" }));
    await screen.findByText("Payment Successful!");
    expect(mocks.payIntent).toHaveBeenCalledWith(
      expect.objectContaining({ paymentMethod: "HBX" }),
    );
  });

  it("downloads a receipt for the fee", async () => {
    const user = userEvent.setup();
    mocks.buildReceiptPdf.mockResolvedValue({
      doc: "pdf",
      filename: "wrhse-receipt-intent-1.pdf",
    });
    renderDialog();

    await user.click(screen.getByRole("button", { name: "Pay with USDC" }));
    await user.click(
      await screen.findByRole("button", { name: "Download receipt copy" }),
    );

    await waitFor(() =>
      expect(mocks.savePdf).toHaveBeenCalledWith(
        "pdf",
        "wrhse-receipt-intent-1.pdf",
      ),
    );
    expect(mocks.buildReceiptPdf).toHaveBeenCalledWith(
      expect.objectContaining({
        orderId: "intent-1",
        txSignature: "sig-1234567890abcdefXYZ",
        items: [
          { quantity: 1, title: "Public store annual fee", unitPriceUsdc: 150 },
        ],
        totals: { subtotal: 150, vat: 0, fee: 0, total: 150 },
      }),
    );
  });

  it("tells the merchant when the receipt can't be created", async () => {
    const user = userEvent.setup();
    mocks.buildReceiptPdf.mockRejectedValue(new Error("jsPDF failed"));
    renderDialog();

    await user.click(screen.getByRole("button", { name: "Pay with USDC" }));
    await user.click(
      await screen.findByRole("button", { name: "Download receipt copy" }),
    );

    expect(
      await screen.findByText(
        "Could not create the receipt. Please try again.",
      ),
    ).toBeInTheDocument();
  });

  it("stays on checkout without an error when the wallet prompt is dismissed", async () => {
    const user = userEvent.setup();
    mocks.payIntent.mockResolvedValue({ success: false });
    const { onPaid } = renderDialog();

    await user.click(screen.getByRole("button", { name: "Pay with USDC" }));

    await waitFor(() => expect(mocks.payIntent).toHaveBeenCalled());
    expect(onPaid).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Pay with USDC" })).toBeEnabled();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows why the payment couldn't start and reuses the same attempt on retry", async () => {
    const user = userEvent.setup();
    mocks.createStorePublicationFeeIntent
      .mockRejectedValueOnce({
        response: { data: { message: "Store not eligible yet." } },
      })
      .mockRejectedValueOnce(new Error("network"));
    renderDialog();

    await user.click(screen.getByRole("button", { name: "Pay with USDC" }));
    expect(
      await screen.findByText("Store not eligible yet."),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Pay with USDC" }));
    expect(
      await screen.findByText("Could not start the payment. Please try again."),
    ).toBeInTheDocument();

    const [first, second] = mocks.createStorePublicationFeeIntent.mock.calls;
    expect(first[0]).toEqual(expect.any(String));
    expect(second[0]).toBe(first[0]);
  });

  it("shows progress and can't be closed while the wallet is approving", async () => {
    const user = userEvent.setup();
    /** @type {(value: unknown) => void} */
    let approve = () => {};
    mocks.payIntent.mockReturnValue(
      new Promise((resolve) => (approve = resolve)),
    );
    const { onClose } = renderDialog();

    await user.click(screen.getByRole("button", { name: "Pay with USDC" }));
    expect(
      await screen.findByText("Approve in your wallet"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(onClose).not.toHaveBeenCalled();

    approve({ success: true, signature: "sig-1234567890abcdefXYZ" });
    await user.click(await screen.findByRole("button", { name: "Done" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("describes a renewal as relisting without another review", () => {
    renderDialog({ renewal: true });
    expect(screen.getByText("Renewal")).toBeInTheDocument();
    expect(
      screen.getByText(/covers your public listing for another year/),
    ).toBeInTheDocument();
  });
});

describe("StorePublicationPaymentDialog paid fee not yet applied", () => {
  const FEE = { intentId: "intent-9", txSignature: "sig-paid-9" };

  it("keeps a paid fee in session storage when the store update fails", async () => {
    const user = userEvent.setup();
    const onPaid = vi.fn().mockRejectedValueOnce(new Error("down"));
    const first = renderDialog({ onPaid });
    await user.click(screen.getByRole("button", { name: "Pay with USDC" }));
    expect(
      await screen.findByRole("button", { name: "Retry store update" }),
    ).toBeInTheDocument();
    expect(
      JSON.parse(
        sessionStorage.getItem("wrhse.paid-publication-fee.:") ?? "null",
      ),
    ).toEqual({
      intentId: "intent-1",
      txSignature: "sig-1234567890abcdefXYZ",
    });
    expect(first.onPaid).toHaveBeenCalledTimes(1);
  });

  it("opens straight to the retry when a paid fee was left from before a reload", async () => {
    const user = userEvent.setup();
    sessionStorage.setItem("wrhse.paid-publication-fee", JSON.stringify(FEE));
    const { onPaid } = renderDialog();

    expect(
      screen.queryByRole("button", { name: "Pay with USDC" }),
    ).not.toBeInTheDocument();
    await user.click(
      await screen.findByRole("button", { name: "Retry store update" }),
    );
    await waitFor(() => expect(onPaid).toHaveBeenCalledWith(FEE));
    expect(mocks.createStorePublicationFeeIntent).not.toHaveBeenCalled();
    expect(sessionStorage.getItem("wrhse.paid-publication-fee")).toBeNull();
  });

  it("applies a payment the recovery check found completed", async () => {
    mocks.recovered = FEE;
    renderDialog();

    expect(
      await screen.findByRole("button", { name: "Retry store update" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Pay with USDC" }),
    ).not.toBeInTheDocument();
    expect(
      JSON.parse(
        sessionStorage.getItem("wrhse.paid-publication-fee.:") ?? "null",
      ),
    ).toEqual(FEE);
  });

  it("does not offer another account's unapplied fee, and leaves it for them", async () => {
    sessionStorage.setItem(
      "wrhse.paid-publication-fee",
      JSON.stringify({ ...FEE, owner: "user-A:shop" }),
    );
    renderDialog();

    expect(
      await screen.findByRole("button", { name: "Pay with USDC" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Retry store update" }),
    ).not.toBeInTheDocument();
    expect(
      JSON.parse(
        sessionStorage.getItem("wrhse.paid-publication-fee") ?? "null",
      ),
    ).toMatchObject({ ...FEE, owner: "user-A:shop" });
  });

  it("loads only the new owner's held fee when the open dialog changes owner", async () => {
    const user = userEvent.setup();
    const userAFee = { intentId: "user-a-intent", txSignature: "sig-a" };
    const userBFee = { intentId: "user-b-intent", txSignature: "sig-b" };
    sessionStorage.setItem(
      "wrhse.paid-publication-fee.user-A:",
      JSON.stringify(userAFee),
    );
    sessionStorage.setItem(
      "wrhse.paid-publication-fee.user-B:",
      JSON.stringify(userBFee),
    );
    const authReducer = (state = { user: { id: "user-A" } }, action) =>
      action.type === "test/switchUser"
        ? { user: { id: action.userId } }
        : state;
    const store = configureStore({
      reducer: { wallet: walletReducer, auth: authReducer },
    });
    const onPaid = vi.fn().mockResolvedValue(undefined);
    render(
      <Provider store={store}>
        <StorePublicationPaymentDialog open onClose={vi.fn()} onPaid={onPaid} />
      </Provider>,
    );

    expect(
      await screen.findByRole("button", { name: "Retry store update" }),
    ).toBeVisible();
    store.dispatch({ type: "test/switchUser", userId: "user-B" });
    await user.click(
      await screen.findByRole("button", { name: "Retry store update" }),
    );

    await waitFor(() => expect(onPaid).toHaveBeenCalledWith(userBFee));
    expect(
      sessionStorage.getItem("wrhse.paid-publication-fee.user-A:"),
    ).not.toBeNull();
    expect(
      sessionStorage.getItem("wrhse.paid-publication-fee.user-B:"),
    ).toBeNull();
  });

  it("asks for a fresh intent when the payment service refused to rebuild the last one", async () => {
    const user = userEvent.setup();
    mocks.payIntent.mockResolvedValue(false);
    const { rerender } = renderWithRerender();

    await user.click(screen.getByRole("button", { name: "Pay with USDC" }));
    await waitFor(() => expect(mocks.payIntent).toHaveBeenCalledTimes(1));
    mocks.staleIntent = "intent-1";
    rerender();
    await user.click(screen.getByRole("button", { name: "Pay with USDC" }));
    await waitFor(() => expect(mocks.payIntent).toHaveBeenCalledTimes(2));

    const [first, second] = mocks.createStorePublicationFeeIntent.mock.calls;
    expect(second[0]).not.toBe(first[0]);
  });

  it("asks for a new intent when the currency changes after a cancelled attempt", async () => {
    const user = userEvent.setup();
    mocks.payIntent.mockResolvedValueOnce(false);
    renderDialog();

    await user.click(screen.getByRole("button", { name: "Pay with USDC" }));
    await waitFor(() => expect(mocks.payIntent).toHaveBeenCalledTimes(1));
    await user.click(screen.getByRole("combobox", { name: /pay with/i }));
    await user.click(await screen.findByRole("option", { name: "$HBX" }));
    await user.click(screen.getByRole("button", { name: "Pay with $HBX" }));
    await waitFor(() => expect(mocks.payIntent).toHaveBeenCalledTimes(2));

    const [first, second] = mocks.createStorePublicationFeeIntent.mock.calls;
    expect(second[0]).not.toBe(first[0]);
  });
});
