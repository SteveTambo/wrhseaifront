import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createAppStore } from "../../redux/store";
import WishlistFavoriteButton from "./WishlistFavoriteButton";

const mocks = vi.hoisted(() => ({
  addWishlistItem: vi.fn(),
  fetchWishlist: vi.fn(),
  removeWishlistItem: vi.fn(),
  showToast: vi.fn(),
  WISHLIST_QUERY_KEY: ["wishlist"],
}));

vi.mock("../../api/wishlistApi", () => mocks);
vi.mock("../../lib/toastStore", () => ({
  showToast: mocks.showToast,
}));

const product = {
  type: "product" as const,
  id: "product-1",
  title: "Coastline Woven Tote",
  storeName: "Nia Studio",
  category: "Accessories",
  price: 48,
  oldPrice: null,
  image: "/img/tote.webp",
  imageAlt: "Woven tote",
  location: "Mombasa, Kenya",
};

const store = {
  type: "store" as const,
  id: "nia-studio",
  tenantSlug: "nia-studio",
  name: "Nia Studio",
  description: null,
  logoUrl: null,
  bannerUrl: null,
  location: "Mombasa, Kenya",
};

let wishlistItems: Array<
  (typeof product & { savedAt: string }) | (typeof store & { savedAt: string })
>;

function renderButton(item: typeof product | typeof store) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <Provider store={createAppStore()}>
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <WishlistFavoriteButton item={item} />
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>,
  );
}

describe("WishlistFavoriteButton", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    wishlistItems = [];
    mocks.fetchWishlist.mockImplementation(() =>
      Promise.resolve(wishlistItems),
    );
    mocks.addWishlistItem.mockImplementation(async ({ type }) => {
      const item = type === "product" ? product : store;
      wishlistItems = [
        ...wishlistItems,
        { ...item, savedAt: "2026-11-28T12:00:00.000Z" },
      ];
    });
    mocks.removeWishlistItem.mockResolvedValue(undefined);
  });

  it("adds a product to favourites and updates its pressed state", async () => {
    renderButton(product);

    const addButton = await screen.findByRole("button", {
      name: "Add Coastline Woven Tote to your favourites",
    });
    fireEvent.click(addButton);

    await waitFor(() =>
      expect(mocks.addWishlistItem).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "product",
          id: product.id,
        }),
      ),
    );
    expect(
      await screen.findByRole("button", {
        name: "Remove Coastline Woven Tote from your favourites",
      }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(mocks.showToast).toHaveBeenCalledWith(
      "Coastline Woven Tote saved to your wishlist.",
      "success",
    );
  });

  it("shows a spinner and busy state until the save request completes", async () => {
    let finishSave: (() => void) | undefined;
    mocks.addWishlistItem.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finishSave = resolve;
        }),
    );
    renderButton(product);

    const addButton = await screen.findByRole("button", {
      name: "Add Coastline Woven Tote to your favourites",
    });
    fireEvent.click(addButton);

    expect(addButton).toHaveAttribute("aria-busy", "true");
    expect(addButton).toBeDisabled();
    expect(addButton.querySelector(".wishlistFavoriteSpinner")).toBeTruthy();

    await act(async () => {
      finishSave?.();
    });
    await waitFor(() =>
      expect(addButton).toHaveAttribute("aria-busy", "false"),
    );
  });

  it("adds a store to favourite stores", async () => {
    renderButton(store);

    fireEvent.click(
      await screen.findByRole("button", {
        name: "Add Nia Studio to your favourite stores",
      }),
    );

    await waitFor(() =>
      expect(mocks.addWishlistItem).toHaveBeenCalledWith(
        expect.objectContaining({
          type: "store",
          id: store.id,
        }),
      ),
    );
    expect(
      await screen.findByRole("button", {
        name: "Remove Nia Studio from your favourite stores",
      }),
    ).toHaveAttribute("aria-pressed", "true");
  });
});
