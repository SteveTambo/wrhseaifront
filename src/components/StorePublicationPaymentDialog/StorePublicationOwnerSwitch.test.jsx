import React from "react";
import { configureStore } from "@reduxjs/toolkit";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { describe, expect, it, vi } from "vitest";
import StorePublicationPaymentDialog from "./StorePublicationPaymentDialog";
import walletReducer from "../../redux/walletSlice";

vi.mock("../../hooks/payment/useIntentPayment", () => ({
  default: () => ({ loading: false, error: null, payIntent: vi.fn() }),
}));

describe("StorePublicationPaymentDialog owner changes", () => {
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
    const authReducer = (
      state = { user: { id: "user-A" } },
      /** @type {{ type: string, userId?: string }} */ action,
    ) =>
      action.type === "test/switchUser"
        ? { user: { id: action.userId ?? "" } }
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
    act(() => store.dispatch({ type: "test/switchUser", userId: "user-B" }));
    expect(await screen.findByText(/sig-b/)).toBeVisible();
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
});
