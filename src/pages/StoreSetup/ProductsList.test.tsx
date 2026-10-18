import { renderWithQueryClient as render } from "../../test/renderWithQueryClient";
import React from "react";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { render as plainRender } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient as appQueryClient } from "../../lib/queryClient";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import authReducer from "../../redux/authSlice";
import { AccountQueryProvider } from "../../lib/accountQueryScope";
import ProductsList from "./ProductsList";
import type {
  fetchMyProducts,
  fetchSharedProducts,
  fetchProductsSharedByMe,
  shareProduct,
  setProductPinned,
} from "../../api/storeApi";
import type { fetchTeamMembers } from "../../api/accountApi";
import type { showToast } from "../../lib/toastStore";

const mockFetchMyProducts = vi.fn();
const mockFetchSharedProducts = vi.fn();
const mockFetchProductsSharedByMe = vi.fn();
const mockFetchTeamMembers = vi.fn();
const mockShareProduct = vi.fn();
const mockSetProductPinned = vi.fn();
const mockShowToast = vi.fn();

vi.mock("../../api/storeApi", () => ({
  fetchMyProducts: (...args: Parameters<typeof fetchMyProducts>) =>
    mockFetchMyProducts(...args),
  fetchSharedProducts: (...args: Parameters<typeof fetchSharedProducts>) =>
    mockFetchSharedProducts(...args),
  fetchProductsSharedByMe: (
    ...args: Parameters<typeof fetchProductsSharedByMe>
  ) => mockFetchProductsSharedByMe(...args),
  shareProduct: (...args: Parameters<typeof shareProduct>) =>
    mockShareProduct(...args),
  setProductPinned: (...args: Parameters<typeof setProductPinned>) =>
    mockSetProductPinned(...args),
  deleteProduct: vi.fn(),
}));

vi.mock("../../api/accountApi", () => ({
  fetchTeamMembers: (...args: Parameters<typeof fetchTeamMembers>) =>
    mockFetchTeamMembers(...args),
}));

vi.mock("../../lib/toastStore", () => ({
  showToast: (...args: Parameters<typeof showToast>) => mockShowToast(...args),
}));

describe("ProductsList", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetchMyProducts.mockResolvedValue([
      {
        id: 1,
        title: "Main product",
        price: "10.00",
        quantity: 4,
        type: "normal",
      },
    ]);
    mockFetchSharedProducts.mockResolvedValue([
      {
        id: 101,
        title: "Shared product",
        price: "12.00",
        quantity: 2,
        type: "featured",
        shared: true,
      },
    ]);
    mockFetchTeamMembers.mockResolvedValue([
      { id: "u-2", username: "teammate", email: "teammate@example.com" },
    ]);
    mockFetchProductsSharedByMe.mockResolvedValue([]);
    mockSetProductPinned.mockImplementation(async (id, input) => ({
      id,
      ...input,
    }));
  });

  it("pins an owned product from the desktop product row", async () => {
    render(
      <MemoryRouter>
        <ProductsList />
      </MemoryRouter>,
    );

    const pinButton = await screen.findByRole("switch", {
      name: "Pin Main product to storefront",
    });
    await userEvent.click(pinButton);

    await waitFor(() =>
      expect(mockSetProductPinned).toHaveBeenCalledWith(1, {
        isPinned: true,
      }),
    );
    expect(
      await screen.findByRole("switch", {
        name: "Unpin Main product to storefront",
      }),
    ).toHaveAttribute("aria-checked", "true");
  });

  it("moves a product to the top when it is pinned", async () => {
    mockFetchMyProducts.mockResolvedValueOnce([
      {
        id: 1,
        title: "First product",
        price: "10.00",
        quantity: 4,
      },
      {
        id: 2,
        title: "Pinned later",
        price: "12.00",
        quantity: 2,
      },
    ]);

    render(
      <MemoryRouter>
        <ProductsList />
      </MemoryRouter>,
    );

    await userEvent.click(
      await screen.findByRole("switch", {
        name: "Pin Pinned later to storefront",
      }),
    );

    await waitFor(() => {
      const rows = screen.getAllByRole("row").slice(1);
      expect(rows[0]).toHaveTextContent("Pinned later");
      expect(rows[1]).toHaveTextContent("First product");
    });
  });
  it("shows a shared products tab and hides edit/delete actions for shared rows", async () => {
    render(
      <MemoryRouter>
        <ProductsList />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole("heading", { name: "Products" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Shared with me" }),
    ).toBeInTheDocument();

    await waitFor(() => expect(mockFetchSharedProducts).toHaveBeenCalled());

    const button = screen.getByRole("button", { name: "Shared with me" });
    await userEvent.click(button);

    expect(await screen.findByText("Shared product")).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Edit" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Archive" }),
    ).not.toBeInTheDocument();
  });

  it("shows each shared product once with a recipient list", async () => {
    mockFetchProductsSharedByMe.mockResolvedValue([
      {
        id: 7,
        title: "Event scanner pass",
        price: "3.00",
        quantity: 97,
        img: "https://example.com/pass.jpg",
        sharedWith: [
          { id: "u-2", username: "stevetambo" },
          { id: "u-3", username: "ivana" },
        ],
        isShared: true,
      },
    ]);

    render(
      <MemoryRouter>
        <ProductsList />
      </MemoryRouter>,
    );
    await userEvent.click(
      await screen.findByRole("button", { name: "Products I shared" }),
    );

    expect(
      await screen.findByRole("heading", { name: "Event scanner pass" }),
    ).toBeInTheDocument();
    expect(screen.getByText("stevetambo")).toBeInTheDocument();
    expect(screen.getByText("ivana")).toBeInTheDocument();
    expect(screen.getByText("Shared access")).toBeInTheDocument();
    expect(screen.queryAllByText("Event scanner pass")).toHaveLength(1);
  });

  it("keeps the product list visible if team/shared fetches fail", async () => {
    mockFetchSharedProducts.mockRejectedValueOnce(
      new Error("Request failed with status code 500"),
    );
    mockFetchTeamMembers.mockRejectedValueOnce(
      new Error("Request failed with status code 500"),
    );

    render(
      <MemoryRouter>
        <ProductsList />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Main product")).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("button", { name: "Shared with me" }),
    );

    expect(
      await screen.findByText("Could not load products shared with you."),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("No products shared with you yet."),
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Shared product")).toBeInTheDocument();
  });

  it("loads another merchant page without dropping the first one", async () => {
    mockFetchMyProducts.mockImplementation(async (params) =>
      params?.cursor
        ? [{ id: 31, title: "Product 31", price: 3, quantity: 1 }]
        : Array.from({ length: 30 }, (_, index) => ({
            id: index + 1,
            title: `Product ${index + 1}`,
            price: 3,
            quantity: 1,
          })),
    );
    render(
      <MemoryRouter>
        <ProductsList />
      </MemoryRouter>,
    );

    await userEvent.click(
      await screen.findByRole("button", { name: "Load more products" }),
    );
    expect(await screen.findByText("Product 31")).toBeInTheDocument();
    expect(screen.getByText("Product 1")).toBeInTheDocument();
    expect(mockFetchMyProducts).toHaveBeenCalledWith(
      expect.objectContaining({ cursor: 30, pageSize: 30 }),
    );
  });

  it("keeps loaded-more products after pinning a first-page product", async () => {
    const firstPage = Array.from({ length: 30 }, (_, index) => ({
      id: index + 1,
      title: `Product ${index + 1}`,
      price: 3,
      quantity: 1,
    }));
    mockFetchMyProducts.mockImplementation(async (params) =>
      params?.cursor
        ? [{ id: 31, title: "Product 31", price: 3, quantity: 1 }]
        : firstPage,
    );
    // The app's own client: ProductsList invalidates it directly after a pin.
    appQueryClient.clear();
    plainRender(
      <QueryClientProvider client={appQueryClient}>
        <MemoryRouter>
          <ProductsList />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await userEvent.click(
      await screen.findByRole("button", { name: "Load more products" }),
    );
    expect(await screen.findByText("Product 31")).toBeInTheDocument();
    await userEvent.click(
      await screen.findByRole("switch", {
        name: "Pin Product 1 to storefront",
      }),
    );

    await waitFor(() =>
      expect(mockSetProductPinned).toHaveBeenCalledWith(1, { isPinned: true }),
    );
    // Pinning refreshes the first-page overview; the loaded page must survive.
    await waitFor(() =>
      expect(
        mockFetchMyProducts.mock.calls.filter(([params]) => !params?.cursor)
          .length,
      ).toBeGreaterThan(1),
    );
    await waitFor(() =>
      expect(mockFetchMyProducts.mock.results.length).toBeGreaterThan(2),
    );
    expect(screen.getByText("Product 31")).toBeInTheDocument();
    expect(screen.getByText("Product 1")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Load more products" }),
    ).not.toBeInTheDocument();
    appQueryClient.clear();
  });

  it("accepts legacy team-members that only expose an id field when sharing", async () => {
    mockFetchTeamMembers.mockResolvedValueOnce([
      { id: "legacy-user-42", username: "legacy teammate" },
    ]);

    const store = configureStore({
      reducer: { auth: authReducer },
      preloadedState: {
        auth: {
          user: { id: "owner", username: "Owner", email: "owner@example.com" },
        },
      },
    });
    appQueryClient.clear();
    const view = plainRender(
      <QueryClientProvider client={appQueryClient}>
        <Provider store={store}>
          <AccountQueryProvider>
            <MemoryRouter>
              <ProductsList />
            </MemoryRouter>
          </AccountQueryProvider>
        </Provider>
      </QueryClientProvider>,
    );

    await waitFor(() => expect(mockFetchTeamMembers).toHaveBeenCalled());

    const select = await screen.findByRole("combobox");
    await userEvent.click(select);
    await userEvent.click(
      screen.getByRole("option", { name: "legacy teammate" }),
    );

    // Keep the follow-up read pending so the assertion observes the confirmed
    // mutation's immediate update of the account-scoped, unfiltered cache.
    mockFetchMyProducts.mockImplementationOnce(() => new Promise(() => {}));

    await userEvent.click(screen.getByRole("button", { name: "Share" }));

    await waitFor(() =>
      expect(mockShareProduct).toHaveBeenCalledWith(1, "legacy-user-42"),
    );
    await waitFor(() =>
      expect(
        appQueryClient.getQueryData<{ productsSharedByMe: unknown }>([
          "merchant-products-overview",
          { accountId: "owner" },
        ])?.productsSharedByMe,
      ).toEqual([
        expect.objectContaining({
          id: 1,
          sharedWith: [expect.objectContaining({ id: "legacy-user-42" })],
        }),
      ]),
    );
    view.unmount();
    appQueryClient.clear();
  });

  it("can share with a teammate beyond the first 20 members", async () => {
    mockFetchTeamMembers.mockResolvedValueOnce(
      Array.from({ length: 21 }, (_, index) => ({
        id: `membership-${index + 1}`,
        userId: `user-${index + 1}`,
        username: `Teammate ${index + 1}`,
      })),
    );
    render(
      <MemoryRouter>
        <ProductsList />
      </MemoryRouter>,
    );

    await userEvent.click(await screen.findByRole("combobox"));
    await userEvent.click(screen.getByRole("option", { name: "Teammate 21" }));
    await userEvent.click(screen.getByRole("button", { name: "Share" }));

    await waitFor(() =>
      expect(mockShareProduct).toHaveBeenCalledWith(1, "user-21"),
    );
  });

  it("shows the duplicate-share error returned by the API", async () => {
    mockShareProduct.mockRejectedValueOnce({
      response: {
        data: { message: "This user is already added to your team" },
      },
    });

    render(
      <MemoryRouter>
        <ProductsList />
      </MemoryRouter>,
    );

    const select = await screen.findByRole("combobox");
    await userEvent.click(select);
    await userEvent.click(screen.getByRole("option", { name: "teammate" }));
    await userEvent.click(screen.getByRole("button", { name: "Share" }));

    await waitFor(() =>
      expect(mockShowToast).toHaveBeenCalledWith(
        "This user is already added to your team",
        "error",
        5000,
      ),
    );
  });
});
