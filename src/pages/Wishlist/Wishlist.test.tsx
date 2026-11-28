import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAppStore } from "../../redux/store";
import Wishlist from "./Wishlist";

const mocks = vi.hoisted(() => ({
  addWishlistItem: vi.fn(),
  fetchWishlist: vi.fn(),
  removeWishlistItem: vi.fn(),
  WISHLIST_QUERY_KEY: ["wishlist"],
}));

vi.mock("../../api/wishlistApi", () => mocks);

const sampleProduct = {
  type: "product" as const,
  id: "demo-tote",
  title: "Coastline Woven Tote",
  storeName: "Nia Studio",
  category: "HANDWOVEN · ACCESSORIES",
  price: 48,
  oldPrice: 58,
  image: "/img/category-muse-07.webp",
  imageAlt: "Woven tote",
  savedAt: "2026-11-26T12:00:00.000Z",
  location: "Mombasa, Kenya",
};

const sampleStore = {
  type: "store" as const,
  id: "nia-studio",
  tenantSlug: "nia-studio",
  name: "Nia Studio",
  description: "Independent fashion and handcrafted accessories.",
  logoUrl: null,
  bannerUrl: "/img/hero-4-800.webp",
  savedAt: "2026-11-26T12:00:00.000Z",
  location: "Mombasa, Kenya",
};

let wishlistItems: Array<typeof sampleProduct | typeof sampleStore>;

function renderWishlist() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <Provider store={createAppStore()}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <Wishlist />
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>,
  );
}

describe("Wishlist", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    wishlistItems = [sampleProduct];
    mocks.fetchWishlist.mockImplementation(() =>
      Promise.resolve(wishlistItems),
    );
    mocks.removeWishlistItem.mockImplementation(async (type, id) => {
      wishlistItems = wishlistItems.filter(
        (item) => item.type !== type || item.id !== id,
      );
    });
    mocks.addWishlistItem.mockResolvedValue(undefined);
  });

  it("renders saved products and their summary", async () => {
    renderWishlist();

    await waitFor(() => expect(mocks.fetchWishlist).toHaveBeenCalled());
    expect(
      await screen.findByRole("heading", { name: "Coastline Woven Tote" }),
    ).toBeVisible();
    expect(
      within(screen.getByRole("article")).getByText("48.00 USDC"),
    ).toBeVisible();
    expect(screen.getByText("Saved finds: 1")).toBeVisible();
    expect(screen.getByRole("tab", { name: /^Products/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(
      screen.getByRole("link", { name: /Coastline Woven Tote/ }),
    ).toHaveAttribute("href", "/product/demo-tote");
  });

  it("switches to the stores tab and shows saved stores", async () => {
    wishlistItems = [sampleProduct, sampleStore];
    renderWishlist();

    const storesTab = await screen.findByRole("tab", { name: /^Stores/ });
    fireEvent.click(storesTab);

    expect(storesTab).toHaveAttribute("aria-selected", "true");
    expect(
      await screen.findByRole("heading", { name: "Nia Studio" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: /Nia Studio/ })).toHaveAttribute(
      "href",
      "/store/nia-studio",
    );
  });

  it("removes a saved item after the API confirms the change", async () => {
    renderWishlist();
    const removeButton = await screen.findByRole("button", {
      name: "Remove Coastline Woven Tote from your favourites",
    });

    fireEvent.click(removeButton);

    await waitFor(() =>
      expect(mocks.removeWishlistItem).toHaveBeenCalledWith(
        "product",
        "demo-tote",
      ),
    );
    expect(
      await screen.findByRole("heading", {
        name: "No favourite products yet.",
      }),
    ).toBeVisible();
  });

  it("offers a retry when the wishlist API is unavailable", async () => {
    mocks.fetchWishlist.mockRejectedValue(new Error("offline"));
    renderWishlist();

    expect(
      await screen.findByRole("heading", {
        name: "Your wishlist couldn’t load.",
      }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(mocks.fetchWishlist).toHaveBeenCalledTimes(2));
  });
});
