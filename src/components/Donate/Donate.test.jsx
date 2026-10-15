// @ts-nocheck
import React from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";
import walletReducer from "../../redux/walletSlice";

const mocks = vi.hoisted(() => ({
  showToast: vi.fn(),
  getActiveProvider: vi.fn(),
  detectCountry: vi.fn(),
  payment: null,
  hookArgs: null,
}));

vi.mock("../../lib/toastStore", () => ({ showToast: mocks.showToast }));
vi.mock("../../hooks/useBackButton", () => ({ default: vi.fn() }));
vi.mock("qrcode", () => ({
  default: { toDataURL: vi.fn(async () => "data:image/png;base64,qr") },
}));
vi.mock("../../walletProviders", () => ({
  getActiveProvider: mocks.getActiveProvider,
}));
vi.mock("../../lib/detectCountry", () => ({
  detectCountry: mocks.detectCountry,
}));
vi.mock("../../lib/deliveryLocations", () => ({
  SUPPORTED_COUNTRIES: ["KE"],
  getCountryName: () => "Kenya",
  getStatesOfCountry: () => [{ isoCode: "30", name: "Nairobi" }],
  getCitiesOfState: () => ["Nairobi"],
  loadDeliveryLocations: vi.fn(async () => ({})),
}));
vi.mock("../../hooks/payment/useDonationPayment", () => ({
  default: (args) => {
    mocks.hookArgs = args;
    return mocks.payment;
  },
}));

import Donate from "./Donate";

const store = { id: 1, name: "VIPWC" };

function renderDonate({ walletAddress = "wallet-1" } = {}) {
  const reduxStore = configureStore({
    reducer: { wallet: walletReducer },
    preloadedState: { wallet: { address: walletAddress } },
  });
  const tree = () => (
    <Provider store={reduxStore}>
      <Donate store={store} />
    </Provider>
  );
  const view = render(tree());
  // Re-renders after a test changes the mocked payment state.
  return { ...view, refresh: () => view.rerender(tree()) };
}

const openAndChoose = async (amountLabel = "$25") => {
  fireEvent.click(screen.getByRole("button", { name: /donate/i }));
  fireEvent.click(await screen.findByRole("button", { name: amountLabel }));
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getActiveProvider.mockReturnValue({});
  mocks.detectCountry.mockResolvedValue("ke");
  mocks.payment = {
    loading: false,
    error: null,
    txSignature: null,
    pendingRecord: null,
    finalizing: false,
    pay: vi.fn(async () => true),
    recordDonation: vi.fn(),
    reset: vi.fn(),
  };
});

describe("Donate", () => {
  it("returns to the details with the error when a replacement QR code can't be prepared", async () => {
    const { refresh } = renderDonate({ walletAddress: null });
    await openAndChoose("$25");
    expect(await screen.findByText("Confirm Donation")).toBeInTheDocument();

    mocks.payment.scan = {
      intentId: "old-intent",
      paymentMethod: "USDC",
      totalUsdc: 25,
      expiresAt: new Date(Date.now() - 1000).toISOString(),
      qrUrl: "solana:old",
      payload: {},
    };
    refresh();
    expect(
      await screen.findByRole("button", { name: "New QR code" }),
    ).toBeVisible();

    // The code is released but its replacement could not be made.
    mocks.payment.scan = null;
    mocks.payment.error = "Could not prepare the QR code. Please try again.";
    refresh();
    expect(await screen.findByText("Confirm Donation")).toBeInTheDocument();
    expect(screen.getByText(/Could not prepare the QR code/)).toBeVisible();
  });

  it("opens without a connected wallet and offers scan to pay", async () => {
    renderDonate({ walletAddress: null });
    fireEvent.click(screen.getByRole("button", { name: /donate/i }));

    expect(await screen.findByText("Donate to VIPWC")).toBeVisible();
    expect(screen.getByRole("radio", { name: "Scan to pay" })).toBeChecked();
    expect(mocks.showToast).not.toHaveBeenCalled();
  });

  it("won't continue with an invalid custom amount", async () => {
    renderDonate();
    fireEvent.click(screen.getByRole("button", { name: /donate/i }));
    fireEvent.change(await screen.findByLabelText("Amount (USDC)"), {
      target: { value: "0" },
    });

    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
  });

  it("carries the chosen amount to confirmation and only enables paying after consent", async () => {
    renderDonate();
    await openAndChoose("$25");

    expect(await screen.findByText("Confirm Donation")).toBeInTheDocument();
    expect(mocks.hookArgs.amount).toBe(25);
    const payButton = screen.getByRole("button", { name: "Donate 25 USDC" });
    expect(payButton).toBeDisabled();

    await screen.findByLabelText("Full Name");
    fireEvent.click(screen.getByRole("checkbox"));
    expect(payButton).toBeEnabled();
  });

  it("validates the donor's details in order before paying", async () => {
    renderDonate();
    await openAndChoose();
    await screen.findByLabelText("Full Name");

    expect(mocks.hookArgs.validateForm()).toBe("Full name is required.");
    fireEvent.change(screen.getByLabelText("Full Name"), {
      target: { value: "Ada" },
    });
    expect(mocks.hookArgs.validateForm()).toBe("Email is required.");
  });

  it("blocks donations from countries WRHSE doesn't serve", async () => {
    mocks.detectCountry.mockResolvedValue("us");
    renderDonate();
    await openAndChoose();

    expect(
      await screen.findByText(/doesn't currently deliver to your location/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("checkbox"));
    expect(screen.getByRole("button", { name: /^Donate \d/ })).toBeDisabled();
  });

  it("shows the thank-you step with a transaction link once paid", async () => {
    const view = renderDonate();
    await openAndChoose("$10");
    await screen.findByLabelText("Full Name");
    fireEvent.click(screen.getByRole("checkbox"));

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Donate 10 USDC" }));
    });
    mocks.payment.txSignature = "5pe6ADnP";
    view.refresh();

    expect(mocks.payment.pay).toHaveBeenCalledWith("wallet-1");
    expect(await screen.findByText("Thank you!")).toBeInTheDocument();
    expect(
      screen.getByText("Your 10 USDC donation to VIPWC is confirmed."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "View transaction" }),
    ).toHaveAttribute("href", expect.stringContaining("5pe6ADnP"));
  });

  it("offers to retry recording a paid donation instead of paying again", async () => {
    mocks.payment.pendingRecord = { signature: "sig" };
    renderDonate();
    await openAndChoose();

    expect(
      await screen.findByRole("button", { name: "Donation paid" }),
    ).toBeDisabled();
    fireEvent.click(
      screen.getByRole("button", { name: "Retry recording donation" }),
    );
    expect(mocks.payment.recordDonation).toHaveBeenCalledWith({
      signature: "sig",
    });
  });

  it("can't be closed while a payment is in flight", async () => {
    const { refresh } = renderDonate();
    fireEvent.click(screen.getByRole("button", { name: /donate/i }));
    await screen.findByText("Donate to VIPWC");

    mocks.payment.loading = true;
    refresh();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.getByText("Donate to VIPWC")).toBeInTheDocument();
    expect(mocks.payment.reset).not.toHaveBeenCalled();

    mocks.payment.loading = false;
    refresh();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() =>
      expect(screen.queryByText("Donate to VIPWC")).toBeNull(),
    );
    expect(mocks.payment.reset).toHaveBeenCalled();
  });
});
