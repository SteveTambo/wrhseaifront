import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import cartReducer from "../../redux/cartReducer";
import authReducer from "../../redux/authSlice";
import walletReducer from "../../redux/walletSlice";
import Navbar from "./Navbar";

const mocks = vi.hoisted(() => ({
  fetchAreas: vi.fn(),
  fetchAccount: vi.fn(),
  detectCountry: vi.fn(),
  logout: vi.fn(),
  showToast: vi.fn(),
  connectWallet: vi.fn(),
  disconnectWallet: vi.fn(),
  clearEvmWallet: vi.fn(),
  connectMetaMask: vi.fn(),
  evmWalletAddress: null as string | null,
  solanaWalletAddress: null as string | null,
  discoverEvmWallets: vi.fn(async () => [
    {
      id: "metamask",
      name: "MetaMask",
      brand: "metamask",
      provider: { request: vi.fn() },
    },
  ]),
}));

vi.mock("../../api/marketplaceApi", () => ({ fetchAreas: mocks.fetchAreas }));
vi.mock("../../api/accountApi", () => ({ fetchAccount: mocks.fetchAccount }));
vi.mock("../../lib/detectCountry", () => ({
  detectCountry: mocks.detectCountry,
}));
vi.mock("../../api/authApi", () => ({ logout: mocks.logout }));
vi.mock("../../lib/toastStore", () => ({ showToast: mocks.showToast }));
vi.mock("../../lib/evmWallet", () => ({
  discoverEvmWallets: mocks.discoverEvmWallets,
}));
vi.mock("../../hooks/useWalletConnection", () => ({
  default: () => ({
    walletAddress: mocks.solanaWalletAddress,
    usdcBalance: null,
    connectWallet: mocks.connectWallet,
    disconnectWallet: mocks.disconnectWallet,
  }),
}));
vi.mock("./useNavbarMetaMask", () => ({
  default: () => ({
    evmWalletAddress: mocks.evmWalletAddress,
    evmWalletName: mocks.evmWalletAddress ? "MetaMask" : null,
    evmUsdcBalance: null,
    evmUsdcBalanceLoading: false,
    connectMetaMask: mocks.connectMetaMask,
    clearEvmWallet: mocks.clearEvmWallet,
  }),
}));
vi.mock("../../walletProviders", () => ({
  listWalletProviders: () => [
    {
      id: "phantom",
      name: "Phantom",
      icon: "/phantom.png",
      installed: true,
      canOpenInApp: false,
    },
  ],
  isMobileDevice: () => false,
}));
vi.mock("../../hooks/useBackButton", () => ({ default: () => {} }));
vi.mock("../Cart/Cart", () => ({ default: () => null }));

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    disconnect() {}
  },
);

function renderNavbar() {
  const store = configureStore({
    reducer: { cart: cartReducer, auth: authReducer, wallet: walletReducer },
    preloadedState: {
      cart: { products: [] },
      auth: {
        user: { id: 1, username: "saved-user", email: "saved@example.com" },
      },
      wallet: { address: null },
    },
  });
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <Navbar />
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>,
  );
}

describe("Navbar actions", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.fetchAreas.mockResolvedValue([]);
    mocks.fetchAccount.mockResolvedValue({
      id: 1,
      username: "saved-user",
      email: "saved@example.com",
    });
    mocks.detectCountry.mockResolvedValue("ke");
    mocks.connectWallet.mockResolvedValue(true);
    mocks.disconnectWallet.mockResolvedValue(undefined);
    mocks.connectMetaMask.mockResolvedValue(true);
    mocks.evmWalletAddress = null;
    mocks.solanaWalletAddress = null;
    mocks.discoverEvmWallets.mockResolvedValue([
      {
        id: "metamask",
        name: "MetaMask",
        brand: "metamask",
        provider: { request: vi.fn() },
      },
    ]);
  });

  it("opens search from the navbar", async () => {
    renderNavbar();
    expect(
      screen.queryByRole("dialog", { name: "Search products" }),
    ).not.toBeInTheDocument();
    fireEvent.click(
      screen.getAllByRole("button", { name: "Search products" })[0],
    );
    expect(
      await screen.findByRole("dialog", { name: "Search products" }),
    ).toBeVisible();
    await waitFor(() => expect(mocks.fetchAreas).toHaveBeenCalledOnce());
  });

  it("loads shop areas only when the Shop menu opens", async () => {
    renderNavbar();
    expect(mocks.fetchAreas).not.toHaveBeenCalled();

    fireEvent.click(await screen.findByRole("button", { name: "Shop" }));

    await waitFor(() => expect(mocks.fetchAreas).toHaveBeenCalledOnce());
  });

  it("shows progress while shop areas are loading", async () => {
    mocks.fetchAreas.mockReturnValue(new Promise(() => {}));
    renderNavbar();

    fireEvent.click(await screen.findByRole("button", { name: "Shop" }));

    const loadingStatus = await screen.findByRole("status");
    expect(loadingStatus).toHaveAttribute("aria-busy", "true");
    expect(loadingStatus).toHaveTextContent("Loading shop areas…");
    expect(
      loadingStatus.querySelectorAll(".areasMenuSkeletonLine"),
    ).toHaveLength(3);
  });

  it("opens the wallet picker from the connect button", async () => {
    renderNavbar();
    expect(screen.queryByText("Connect a wallet")).not.toBeInTheDocument();
    const buttons = await screen.findAllByRole("button", {
      name: "Connect Wallet",
    });
    fireEvent.click(buttons[0]);
    expect(await screen.findByText("Connect a wallet")).toBeVisible();
  });

  it("clears MetaMask state after connecting Phantom", async () => {
    mocks.evmWalletAddress = "0x1111111111111111111111111111111111111111";
    renderNavbar();
    fireEvent.click(
      (await screen.findAllByRole("button", { name: /MetaMask/ }))[0],
    );
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(
      await within(dialog).findByRole("button", { name: /Phantom/ }),
    );

    await waitFor(() => {
      expect(mocks.connectWallet).toHaveBeenCalledWith("phantom");
      expect(mocks.clearEvmWallet).toHaveBeenCalledOnce();
    });
  });

  it("disconnects the Solana wallet after connecting MetaMask", async () => {
    mocks.evmWalletAddress = "0x1111111111111111111111111111111111111111";
    mocks.solanaWalletAddress = "solana-address";
    renderNavbar();
    fireEvent.click(
      (await screen.findAllByRole("button", { name: /MetaMask/ }))[0],
    );
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(
      await within(dialog).findByRole("button", { name: /MetaMask/ }),
    );

    await waitFor(() => {
      expect(mocks.connectMetaMask).toHaveBeenCalled();
      expect(mocks.disconnectWallet).toHaveBeenCalledOnce();
    });
  });

  it("restores page scrolling and focus when Escape closes the mobile menu", async () => {
    renderNavbar();
    const trigger = screen.getByRole("button", { name: "Open menu" });
    fireEvent.click(trigger);
    await waitFor(() => expect(document.body.style.overflow).toBe("hidden"));
    fireEvent.keyDown(document, { key: "Escape" });
    await waitFor(() => expect(document.body.style.overflow).toBe(""));
    expect(trigger).toHaveFocus();
  });

  it("keeps the signed-in menu open and reports a failed logout", async () => {
    mocks.logout.mockRejectedValue(new Error("offline"));
    renderNavbar();
    const menu = await screen.findByRole("button", { name: "Account menu" });
    fireEvent.click(menu);
    /** @type {HTMLElement | null} */
    const accountMenu = document.querySelector<HTMLElement>(".accountMenu");
    if (!accountMenu) throw new Error("Account menu did not open");
    fireEvent.click(
      within(accountMenu).getByRole("button", { name: "Log out" }),
    );
    await waitFor(() =>
      expect(mocks.showToast).toHaveBeenCalledWith(
        "Could not log out. Check your connection and try again.",
        "error",
      ),
    );
    expect(within(accountMenu).getByText("saved-user")).toBeVisible();
  });

  it("offers the wishlist in the signed-in account menu", async () => {
    renderNavbar();
    fireEvent.click(
      await screen.findByRole("button", { name: "Account menu" }),
    );

    const accountMenu = document.querySelector<HTMLElement>(".accountMenu");
    if (!accountMenu) throw new Error("Account menu did not open");
    expect(
      await within(accountMenu).findByRole("link", { name: "Wishlist" }),
    ).toHaveAttribute("href", "/account/wishlist");
  });
});
