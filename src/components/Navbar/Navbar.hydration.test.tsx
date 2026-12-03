import { describe, expect, it, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import cartReducer from "../../redux/cartReducer";
import authReducer from "../../redux/authSlice";
import walletReducer from "../../redux/walletSlice";
import Navbar from "./Navbar";
import { fetchAreas } from "../../api/marketplaceApi";

vi.mock("../../api/marketplaceApi", () => ({
  fetchAreas: vi.fn().mockResolvedValue([]),
}));
vi.mock("../../api/accountApi", () => ({
  fetchAccount: vi.fn().mockResolvedValue({
    id: 1,
    username: "saved-user",
    email: "saved@example.com",
  }),
}));
vi.mock("../../lib/detectCountry", () => ({
  detectCountry: vi.fn().mockResolvedValue("ke"),
}));
vi.mock("../../hooks/useWalletConnection", () => ({
  default: () => ({
    walletAddress: null,
    usdcBalance: null,
    connectWallet: vi.fn(),
    disconnectWallet: vi.fn(),
  }),
}));
vi.mock("../../walletProviders", () => ({
  listWalletProviders: () => [],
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

const queryMenu = (selector: string) => {
  const menu = document.querySelector<HTMLElement>(selector);
  if (!menu) throw new Error(`${selector} not rendered`);
  return menu;
};

function renderNavbar() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const store = configureStore({
    reducer: { cart: cartReducer, auth: authReducer, wallet: walletReducer },
    preloadedState: {
      cart: {
        products: [
          {
            id: 1,
            title: "Saved",
            price: 5,
            quantity: 1,
            isConsignment: false,
            supplierWallet: null,
            tenantSlug: null,
            areaIds: [],
          },
        ],
      },
      auth: {
        user: { id: 1, username: "saved-user", email: "saved@example.com" },
      },
      wallet: { address: null },
    },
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

describe("Navbar", () => {
  it("links Beauty and Food in the desktop Shop menu, not the mobile menu", async () => {
    vi.mocked(fetchAreas).mockResolvedValueOnce([
      { id: 1, slug: "fashion", name: "Fashion" },
      { id: 2, slug: "beauty", name: "Beauty" },
      { id: 3, slug: "food", name: "Food" },
    ]);
    const user = userEvent.setup();
    renderNavbar();

    await user.click(await screen.findByRole("button", { name: "Shop" }));
    const desktopMenu = queryMenu(".areasMenu");
    expect(
      within(desktopMenu).getByRole("link", { name: "Beauty" }),
    ).toHaveAttribute("href", "/area/beauty");
    expect(
      within(desktopMenu).getByRole("link", { name: "Food" }),
    ).toHaveAttribute("href", "/area/food");

    // The mobile menu doesn't list the areas: search already does.
    await user.click(screen.getByRole("button", { name: "Open menu" }));
    const mobileMenu = queryMenu(".mobileMenu");
    expect(
      within(mobileMenu).queryByRole("link", { name: "Beauty" }),
    ).not.toBeInTheDocument();
    expect(
      within(mobileMenu).queryByRole("link", { name: "Food" }),
    ).not.toBeInTheDocument();
    expect(within(mobileMenu).queryByText("Shop")).not.toBeInTheDocument();
  });

  it("links both info pages from the Store information menu and the mobile menu", async () => {
    const user = userEvent.setup();
    renderNavbar();

    await user.click(screen.getByRole("button", { name: "Store information" }));
    // Beside Shop on the left, with the other non-shopping links.
    const infoMenu = queryMenu(".left .areasMenu");
    expect(
      within(infoMenu).getByRole("link", { name: "What is WRHSE" }),
    ).toHaveAttribute("href", "/what-is-wrhse");
    expect(
      within(infoMenu).getByRole("link", { name: "What is IVANA" }),
    ).toHaveAttribute("href", "/what-is-ivana");
    expect(
      within(infoMenu).getByRole("link", { name: "Agentic AI Integration" }),
    ).toHaveAttribute("href", "/agentic-ai-integration");

    await user.click(screen.getByRole("button", { name: "Open menu" }));
    const mobileMenu = queryMenu(".mobileMenu");
    expect(
      within(mobileMenu).getByRole("link", { name: "What is IVANA" }),
    ).toHaveAttribute("href", "/what-is-ivana");
    expect(
      within(mobileMenu).getByRole("link", { name: "Agentic AI Integration" }),
    ).toHaveAttribute("href", "/agentic-ai-integration");
  });

  it("puts Analytics after Contact in the desktop navbar and in the mobile menu", async () => {
    const user = userEvent.setup();
    renderNavbar();

    const left = queryMenu(".left");
    const links = within(left)
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"));
    expect(links.indexOf("/status")).toBe(links.indexOf("/contact") + 1);
    expect(
      within(left).getByRole("link", { name: "Analytics" }),
    ).toHaveAttribute("href", "/status");

    await user.click(screen.getByRole("button", { name: "Open menu" }));
    const mobileMenu = queryMenu(".mobileMenu");
    expect(
      within(mobileMenu).getByRole("link", { name: "Analytics" }),
    ).toHaveAttribute("href", "/status");
  });

  it("serves the country flag from the site itself, not a third-party CDN", async () => {
    renderNavbar();

    const flag = await screen.findByRole("img", { name: "KE" });
    expect(flag).toHaveAttribute("src", "/flags/ke.png");
  });

  it("places the mobile wishlist shortcut beside the country flag", async () => {
    renderNavbar();

    const flag = await screen.findByRole("img", { name: "KE" });
    const wishlist = screen.getByRole("link", { name: "Wishlist" });
    expect(flag.parentElement?.nextElementSibling).toBe(wishlist);
    expect(wishlist).toHaveAttribute("href", "/account/wishlist");
  });

  it("hides the flag instead of showing a broken image when it fails to load", async () => {
    renderNavbar();

    const flag = await screen.findByRole("img", { name: "KE" });
    fireEvent.error(flag);

    await waitFor(() => {
      expect(screen.queryByRole("img", { name: "KE" })).not.toBeInTheDocument();
    });
  });

  it("reveals persisted auth/cart values after mount", async () => {
    renderNavbar();

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Cart (1)" }),
      ).toBeInTheDocument();
      expect(screen.getByText("saved-user")).toBeInTheDocument();
    });
  });
});
