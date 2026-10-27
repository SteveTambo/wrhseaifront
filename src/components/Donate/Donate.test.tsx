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

type ScanState = {
  intentId: string;
  paymentMethod: string;
  totalUsdc: number;
  expiresAt: string;
  qrUrl: string;
  payload: object;
};

type PaymentMock = {
  loading: boolean;
  error: string | null;
  txSignature: string | null;
  pendingRecord: { signature: string } | null;
  finalizing: boolean;
  scan?: ScanState | null;
  pay: (wallet: string) => Promise<boolean>;
  recordDonation: (record: { signature: string }) => void;
  reset: () => void;
};

type HookArgs = {
  amount: number;
  validateForm: () => string | null;
};

const mocks = vi.hoisted(() => ({
  showToast: vi.fn(),
  getActiveProvider: vi.fn(),
  detectCountry: vi.fn(),
  payment: null as PaymentMock | null,
  hookArgs: null as HookArgs | null,
}));

// Throws when the hook mock hasn't been set up, so a test fails with a clear
// message instead of a null dereference.
function payment(): PaymentMock {
  if (!mocks.payment) throw new Error("payment mock is not set");
  return mocks.payment;
}

function hookArgs(): HookArgs {
  if (!mocks.hookArgs) throw new Error("useDonationPayment was not called");
  return mocks.hookArgs;
}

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
  default: (args: HookArgs) => {
    mocks.hookArgs = args;
    return mocks.payment;
  },
}));

import Donate from "./Donate";

const store = { id: 1, name: "VIPWC" };

function renderDonate({
  walletAddress = "wallet-1",
}: { walletAddress?: string | null } = {}) {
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

    payment().scan = {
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
    payment().scan = null;
    payment().error = "Could not prepare the QR code. Please try again.";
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
    expect(hookArgs().amount).toBe(25);
    // A donation pays the 1.6% transaction fee but no VAT.
    expect(screen.queryByText("VAT (16%)")).toBeNull();
    expect(
      screen.getByText("Transaction fee (1.6%)").nextSibling,
    ).toHaveTextContent("0.40 USDC");
    expect(screen.getByText("Total to pay").nextSibling).toHaveTextContent(
      "25.40 USDC",
    );
    const payButton = screen.getByRole("button", { name: "Donate 25 USDC" });
    expect(payButton).toBeDisabled();

    await screen.findByLabelText("Full Name");
    fireEvent.click(screen.getByRole("checkbox"));
    expect(payButton).toBeEnabled();
  });

  it("asks the donor for no details, only a real email if one is typed", async () => {
    renderDonate();
    await openAndChoose();
    await screen.findByLabelText("Full Name");

    // Consent is the only thing that has to be ticked; every detail is optional.
    fireEvent.click(screen.getByRole("checkbox"));
    expect(hookArgs().validateForm()).toBeNull();

    fireEvent.change(screen.getByLabelText("Email Address"), {
      target: { value: "not-an-email" },
    });
    expect(hookArgs().validateForm()).toBe(
      "Enter a valid email address, or leave it blank.",
    );
    fireEvent.change(screen.getByLabelText("Email Address"), {
      target: { value: "ada@example.com" },
    });
    expect(hookArgs().validateForm()).toBeNull();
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
    payment().txSignature = "5pe6ADnP";
    view.refresh();

    expect(payment().pay).toHaveBeenCalledWith("wallet-1");
    expect(await screen.findByText("Thank you!")).toBeInTheDocument();
    expect(
      screen.getByText("Your 10 USDC donation to VIPWC is confirmed."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "View transaction" }),
    ).toHaveAttribute("href", expect.stringContaining("5pe6ADnP"));
  });

  it("offers to retry recording a paid donation instead of paying again", async () => {
    payment().pendingRecord = { signature: "sig" };
    renderDonate();
    await openAndChoose();

    expect(
      await screen.findByRole("button", { name: "Donation paid" }),
    ).toBeDisabled();
    fireEvent.click(
      screen.getByRole("button", { name: "Retry recording donation" }),
    );
    expect(payment().recordDonation).toHaveBeenCalledWith({
      signature: "sig",
    });
  });

  it("can't be closed while a payment is in flight", async () => {
    const { refresh } = renderDonate();
    fireEvent.click(screen.getByRole("button", { name: /donate/i }));
    await screen.findByText("Donate to VIPWC");

    payment().loading = true;
    refresh();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.getByText("Donate to VIPWC")).toBeInTheDocument();
    expect(payment().reset).not.toHaveBeenCalled();

    payment().loading = false;
    refresh();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() =>
      expect(screen.queryByText("Donate to VIPWC")).toBeNull(),
    );
    expect(payment().reset).toHaveBeenCalled();
  });
});
