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
  assignWishlistProductGroup: vi.fn(),
  createWishlistProductGroup: vi.fn(),
  fetchWishlist: vi.fn(),
  fetchWishlistProductGroups: vi.fn(),
  removeWishlistItem: vi.fn(),
  WISHLIST_QUERY_KEY: ["wishlist"],
  WISHLIST_GROUPS_QUERY_KEY: ["wishlist", "groups"],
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
  groupId: null,
  quantity: 5,
  availability: "IN_STOCK" as const,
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
  areaName: "Fashion",
};

type TestWishlistProduct = Omit<typeof sampleProduct, "availability"> & {
  availability: "IN_STOCK" | "OUT_OF_STOCK";
};
let wishlistItems: Array<TestWishlistProduct | typeof sampleStore>;
let wishlistGroups: Array<{ id: string; name: string }>;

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

function deferProductGroupMove() {
  let finishMove: (() => void) | undefined;
  mocks.assignWishlistProductGroup.mockImplementation(
    async (productId, groupId) => {
      await new Promise<void>((resolve) => {
        finishMove = resolve;
      });
      wishlistItems = wishlistItems.map((item) =>
        item.type === "product" && item.id === productId
          ? { ...item, groupId }
          : item,
      );
    },
  );
  return () => finishMove?.();
}

function resetWishlistMocks() {
  vi.resetAllMocks();
  wishlistItems = [sampleProduct];
  wishlistGroups = [{ id: "group-general", name: "General" }];
  mocks.fetchWishlist.mockImplementation(() => Promise.resolve(wishlistItems));
  mocks.fetchWishlistProductGroups.mockImplementation(() =>
    Promise.resolve(wishlistGroups),
  );
  mocks.removeWishlistItem.mockImplementation(async (type, id) => {
    wishlistItems = wishlistItems.filter(
      (item) => item.type !== type || item.id !== id,
    );
  });
  mocks.addWishlistItem.mockResolvedValue(undefined);
  mocks.createWishlistProductGroup.mockImplementation(async (name) => {
    const existing = wishlistGroups.find(
      (group) => group.name.toLowerCase() === name.toLowerCase(),
    );
    if (existing) return existing;
    const group = {
      id: `group-${name.toLowerCase().replace(/\s+/g, "-")}`,
      name,
    };
    wishlistGroups = [...wishlistGroups, group];
    return group;
  });
  mocks.assignWishlistProductGroup.mockImplementation(
    async (productId, groupId) => {
      wishlistItems = wishlistItems.map((item) =>
        item.type === "product" && item.id === productId
          ? { ...item, groupId }
          : item,
      );
    },
  );
}

beforeEach(resetWishlistMocks);

describe("Wishlist", () => {
  it("renders saved products and their summary", async () => {
    renderWishlist();

    await waitFor(() => expect(mocks.fetchWishlist).toHaveBeenCalled());
    expect(
      await screen.findByRole("heading", { name: "Coastline Woven Tote" }),
    ).toBeVisible();
    expect(
      within(screen.getByRole("article")).getByText("48.00 USDC"),
    ).toBeVisible();
    expect(
      within(screen.getByRole("article")).getByText("In stock: 5"),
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

  it("groups products by store within each product group", async () => {
    wishlistItems = [
      sampleProduct,
      {
        ...sampleProduct,
        id: "demo-scarf",
        title: "Coastline Woven Scarf",
      },
      {
        ...sampleProduct,
        id: "demo-jacket",
        title: "Two-Tone Windbreaker",
        storeName: "Moyo Atelier",
      },
    ];
    renderWishlist();

    const niaStore = await screen.findByRole("region", { name: "Nia Studio" });
    const moyoStore = screen.getByRole("region", { name: "Moyo Atelier" });
    expect(within(niaStore).getAllByRole("article")).toHaveLength(2);
    expect(within(moyoStore).getAllByRole("article")).toHaveLength(1);
    expect(
      within(niaStore).getByRole("heading", { name: "Nia Studio" }),
    ).toBeVisible();
    expect(
      within(moyoStore).getByRole("heading", { name: "Moyo Atelier" }),
    ).toBeVisible();
  });

  it("switches to the stores tab and shows saved stores", async () => {
    wishlistItems = [sampleProduct, sampleStore];
    renderWishlist();

    const storesTab = await screen.findByRole("tab", { name: /^Stores/ });
    fireEvent.click(storesTab);

    expect(storesTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveAttribute(
      "id",
      "wishlist-panel-stores",
    );
    expect(
      await screen.findByRole("heading", { name: "Nia Studio" }),
    ).toBeVisible();
    expect(screen.getByRole("heading", { name: "Fashion" })).toBeVisible();
    expect(screen.getByRole("link", { name: /Nia Studio/ })).toHaveAttribute(
      "href",
      "/store/nia-studio",
    );
  });

  it("creates product groups for organizing saved products", async () => {
    renderWishlist();

    expect(
      await screen.findByText(/New products start in General/),
    ).toBeVisible();
    await screen.findByRole("heading", { name: "Coastline Woven Tote" });
    fireEvent.change(screen.getByLabelText("New product group"), {
      target: { value: "Gift ideas" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add group" }));

    const giftGroup = await screen.findByRole("region", {
      name: "Gift ideas",
    });
    expect(
      within(giftGroup).getByText("No products in this group yet."),
    ).toBeVisible();
  });

  it("moves a saved product between groups", async () => {
    wishlistGroups = [
      ...wishlistGroups,
      { id: "group-gift-ideas", name: "Gift ideas" },
    ];
    const finishMove = deferProductGroupMove();
    renderWishlist();

    await screen.findByRole("heading", { name: "Coastline Woven Tote" });
    fireEvent.change(
      screen.getByRole("combobox", {
        name: "Move Coastline Woven Tote to a product group",
      }),
      { target: { value: "group-gift-ideas" } },
    );

    await waitFor(() =>
      expect(mocks.assignWishlistProductGroup).toHaveBeenCalledWith(
        "demo-tote",
        "group-gift-ideas",
      ),
    );
    expect(
      screen.getByRole("status", { name: "Moving product between groups" }),
    ).toBeVisible();
    expect(screen.getByRole("article")).toHaveAttribute("aria-busy", "true");
    finishMove();
    expect(
      await within(
        screen.getByRole("region", { name: "Gift ideas" }),
      ).findByRole("heading", { name: "Coastline Woven Tote" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("status", { name: "Moving product between groups" }),
    ).not.toBeInTheDocument();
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

describe("Wishlist availability", () => {
  it("shows current stock quantity", async () => {
    renderWishlist();

    const card = await screen.findByRole("article");
    expect(within(card).getByText("In stock: 5")).toBeVisible();
  });

  it("shows sold-out stock instead of a static available label", async () => {
    wishlistItems = [
      { ...sampleProduct, quantity: 0, availability: "OUT_OF_STOCK" },
    ];
    renderWishlist();

    const card = await screen.findByRole("article");
    expect(within(card).getByText("Out of stock")).toBeVisible();
    expect(within(card).queryByText("Available now")).not.toBeInTheDocument();
  });
});
