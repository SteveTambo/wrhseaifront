import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  render,
  screen,
  waitFor,
  within,
  fireEvent,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { MemoryRouter } from "react-router-dom";
import type { UserEvent } from "@testing-library/user-event";

// The delivery step now carries a liability acknowledgement, and the whole
// point of it is that a buyer cannot pay without having ticked it. So these
// assertions are about the GATE, not about the checkbox's presence: a test
// that only queried for the control would still pass against a build where
// the Pay button ignored it.
//
// Everything below the UI is mocked. This file is about the gate; the
// on-chain path has no business running in jsdom.

const mocks = vi.hoisted(() => ({
  getActiveProvider: vi.fn(),
  createPaymentIntent: vi.fn(),
  detectCountry: vi.fn(),
  isMobileBrowser: vi.fn(() => false),
  isMwaAvailable: vi.fn(() => false),
}));

vi.mock("../../walletProviders", () => ({
  getActiveProvider: mocks.getActiveProvider,
  isMobileBrowser: mocks.isMobileBrowser,
  getStoredWalletId: () => "phantom",
  clearStoredWallet: vi.fn(),
  ensureConnected: vi.fn(),
}));

vi.mock("../../createPaymentIntent", () => ({
  createPaymentIntent: mocks.createPaymentIntent,
}));
vi.mock("../../lib/mwaBridge", () => ({
  isMwaAvailable: mocks.isMwaAvailable,
}));

vi.mock("../../makePaymentsRequest", () => ({ makePaymentsRequest: vi.fn() }));
vi.mock("../../api/storeApi", () => ({ recordOrder: vi.fn() }));

// Kenya is the app's own fallback country and is in SUPPORTED_COUNTRIES,
// so the delivery fields render rather than the "we don't ship here" alert.
vi.mock("../../lib/detectCountry", () => ({
  detectCountry: mocks.detectCountry,
}));
vi.mock("../../lib/deliveryLocations", async (importOriginal) => ({
  ...(await importOriginal()),
  loadDeliveryLocations: async () => ({
    states: [{ isoCode: "30", name: "Nairobi County", cities: ["Nairobi"] }],
  }),
}));

// Constructing a Connection would open a real RPC socket.
vi.mock("@solana/web3.js", () => ({
  Connection: class {
    getLatestBlockhash() {
      return { blockhash: "x", lastValidBlockHeight: 1 };
    }
  },
  Transaction: { from: () => ({}) },
}));

import cartReducer from "../../redux/cartReducer";
import authReducer from "../../redux/authSlice";
import walletReducer from "../../redux/walletSlice";
// A plain import (the vi.mock calls above are hoisted over it), not an
// import() in beforeEach: Cart's module graph is heavy, and loaded inside
// the hook it counted against the 10s hook timeout, which a cold load on a
// busy machine could exceed. Loaded here, it happens during collection,
// which has no timeout.
import Cart from "./Cart";

const makeStore = (
  address: string | null = "2gtmbCAGS8M2arh5enzLAcvJtpTxToQoTdLknJSR1NS6",
) =>
  configureStore({
    reducer: { cart: cartReducer, auth: authReducer, wallet: walletReducer },
    preloadedState: {
      cart: {
        products: [
          {
            id: 14,
            title: "Habix WRHSE Giveaway",
            price: 3,
            quantity: 1,
            isConsignment: false,
            supplierWallet: null,
            tenantSlug: null,
            areaIds: [],
          },
        ],
      },
      wallet: {
        address,
      },
    },
  });

beforeEach(async () => {
  vi.clearAllMocks();
  localStorage.setItem(
    "walletAddress",
    "2gtmbCAGS8M2arh5enzLAcvJtpTxToQoTdLknJSR1NS6",
  );
  mocks.getActiveProvider.mockReturnValue({ name: "phantom" });
  mocks.detectCountry.mockResolvedValue("KE");
  mocks.isMobileBrowser.mockReturnValue(false);
  mocks.isMwaAvailable.mockReturnValue(false);
  sessionStorage.clear();
});

// Cart → "Proceed to checkout" → method step → "Continue" → delivery step.
const openDeliveryStep = async (user: UserEvent) => {
  render(
    <Provider store={makeStore()}>
      <MemoryRouter>
        <Cart onClose={() => {}} />
      </MemoryRouter>
    </Provider>,
  );

  await user.click(
    await screen.findByRole("button", { name: /proceed to checkout/i }),
  );
  const dialog = await screen.findByRole("dialog");
  await user.click(
    within(dialog).getByRole("button", { name: /continue|next/i }),
  );
  return screen.findByRole("dialog");
};

describe("Cart — drawer as a modal", () => {
  it("is a labelled dialog that takes focus, locks scrolling and closes on Escape", async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    const { unmount } = render(
      <Provider store={makeStore()}>
        <MemoryRouter>
          <Cart onClose={onClose} />
        </MemoryRouter>
      </Provider>,
    );
    const drawer = await screen.findByRole("dialog", { name: /your cart/i });
    expect(drawer).toHaveAttribute("aria-modal", "true");
    expect(drawer).toHaveFocus();
    expect(document.body.style.overflow).toBe("hidden");

    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);

    unmount();
    expect(document.body.style.overflow).not.toBe("hidden");
  });
});

describe("Cart — emptying the cart", () => {
  it("asks first, keeps the items when declined and clears them when confirmed", async () => {
    const user = userEvent.setup();
    render(
      <Provider store={makeStore()}>
        <MemoryRouter>
          <Cart onClose={() => {}} />
        </MemoryRouter>
      </Provider>,
    );

    await user.click(await screen.findByRole("button", { name: "Reset cart" }));
    expect(
      await screen.findByRole("dialog", { name: "Empty your cart?" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByText("Your cart is empty")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Reset cart" }));
    await user.click(await screen.findByRole("button", { name: "Empty cart" }));
    expect(await screen.findByText("Your cart is empty")).toBeInTheDocument();
  });
});

describe("Cart — delivery consent gate", () => {
  it("lets a desktop buyer enter checkout and delivery without a connected wallet", async () => {
    const user = userEvent.setup();
    localStorage.removeItem("walletAddress");
    mocks.getActiveProvider.mockReturnValue(null);
    render(
      <Provider store={makeStore(null)}>
        <MemoryRouter>
          <Cart onClose={() => {}} />
        </MemoryRouter>
      </Provider>,
    );
    await user.click(
      screen.getByRole("button", { name: /proceed to checkout/i }),
    );
    const scan = await screen.findByRole("radio", { name: "Scan QR code" });
    expect(scan).toBeChecked();
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(
      await screen.findByRole("button", { name: /Show payment QR/ }),
    ).toBeDisabled();
    expect(screen.getByRole("checkbox")).not.toBeChecked();
    expect(mocks.createPaymentIntent).not.toHaveBeenCalled();
  });

  it.each(["mobile browser", "native Android app"])(
    "hides the QR option on %s",
    async (surface) => {
      mocks.isMobileBrowser.mockReturnValue(surface === "mobile browser");
      mocks.isMwaAvailable.mockReturnValue(surface === "native Android app");
      const user = userEvent.setup();
      render(
        <Provider store={makeStore()}>
          <MemoryRouter>
            <Cart onClose={() => {}} />
          </MemoryRouter>
        </Provider>,
      );
      await user.click(
        screen.getByRole("button", { name: /proceed to checkout/i }),
      );
      expect(await screen.findByRole("dialog")).toBeVisible();
      expect(
        screen.queryByRole("radio", { name: "Scan QR code" }),
      ).not.toBeInTheDocument();
    },
  );

  it("keeps the Pay button disabled until the risk acknowledgement is ticked", async () => {
    const user = userEvent.setup();
    const dialog = await openDeliveryStep(user);

    const consent = within(dialog).getByRole("checkbox");
    expect(consent).not.toBeChecked();

    const payButton = within(dialog).getByRole("button", {
      name: /pay & confirm/i,
    });
    expect(payButton).toBeDisabled();

    await user.click(consent);
    await waitFor(() => expect(payButton).toBeEnabled());

    // And back off again — unticking must re-lock it, not latch open.
    await user.click(consent);
    await waitFor(() => expect(payButton).toBeDisabled());
  }, 15000);

  it("never starts a payment while the box is unticked", async () => {
    const user = userEvent.setup();
    const dialog = await openDeliveryStep(user);

    // fireEvent, not user-event: user-event refuses to click a disabled
    // control at all, which would make this pass without ever reaching the
    // button. Firing the event directly is the stricter check — it proves
    // no payment starts even if the click does land.
    fireEvent.click(
      within(dialog).getByRole("button", { name: /pay & confirm/i }),
    );

    expect(mocks.createPaymentIntent).not.toHaveBeenCalled();
  }, 15000);

  it("lists every blank delivery field at once, marks them and focuses the first", async () => {
    const user = userEvent.setup();
    const dialog = await openDeliveryStep(user);
    await user.click(within(dialog).getByRole("checkbox"));
    await user.click(
      within(dialog).getByRole("button", { name: /pay & confirm/i }),
    );

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Please fill in: Full name, Email, Phone number, Province/State, City, Street address.",
    );
    const name = within(dialog).getByLabelText("Full Name");
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(within(dialog).getByLabelText("Street Address")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(name).toHaveFocus();
    expect(mocks.createPaymentIntent).not.toHaveBeenCalled();

    // The mark clears as soon as the field has a value.
    await user.type(name, "Amina");
    expect(name).toHaveAttribute("aria-invalid", "false");
  }, 15000);

  it("states the three things the buyer is accepting", async () => {
    const user = userEvent.setup();
    const dialog = await openDeliveryStep(user);
    const label = within(dialog).getByRole("checkbox").closest("label");
    if (!label) throw new Error("consent checkbox has no label");

    // Irreversibility is the whole point of the acknowledgement.
    expect(label).toHaveTextContent(
      /cannot be reversed, cancelled or refunded/i,
    );
    // WRHSE is the venue, not the seller.
    expect(label).toHaveTextContent(/sold by an independent store/i);
    // And the terms are linked, not just named.
    expect(
      within(label).getByRole("link", { name: /terms of service/i }),
    ).toHaveAttribute("href", "/terms");
  }, 15000);
});
