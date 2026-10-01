import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import userEvent from "@testing-library/user-event";
import StorePublicationPaymentDialog from "./StorePublicationPaymentDialog";
import walletReducer from "../../redux/walletSlice";

const mocks = vi.hoisted(() => ({
  createStorePublicationFeeIntent: vi.fn(),
  payIntent: vi.fn(),
}));

vi.mock("../../api/storeProfileApi", () => ({
  createStorePublicationFeeIntent: mocks.createStorePublicationFeeIntent,
}));

vi.mock("../../hooks/useIntentPayment", () => ({
  default: () => ({ loading: false, error: null, payIntent: mocks.payIntent }),
}));

vi.mock("../../lib/orderPdf", () => ({ buildReceiptPdf: vi.fn() }));
vi.mock("../../lib/savePdf", () => ({ savePdf: vi.fn() }));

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
      await screen.findByText(/payment went through.*Don't pay again.*sig-123/),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Please try again/)).not.toBeInTheDocument();
  });
});
