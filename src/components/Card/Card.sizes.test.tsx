import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { Provider } from "react-redux";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Card from "./Card";
import type { Product } from "../../api/marketplaceApi";
import { createAppStore } from "../../redux/store";
import { useToasts } from "../../lib/toastStore";

const api = vi.hoisted(() => ({
  fetchProduct: vi.fn(),
  fetchAreas: vi.fn(),
}));
vi.mock("../../api/marketplaceApi", () => api);

let testStore = createAppStore();

const Probes = () => (
  <>
    <span data-testid="path">{useLocation().pathname}</span>
    {useToasts().map((toast) => (
      <p key={toast.id}>{toast.message}</p>
    ))}
  </>
);

const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <Provider store={testStore}>
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter>
        <Probes />
        {children}
      </MemoryRouter>
    </QueryClientProvider>
  </Provider>
);

const areas = [
  { id: 7, slug: "fashion", name: "Fashion" },
  { id: 8, slug: "sneakers", name: "Sneakers" },
];

const listing = {
  id: 1,
  title: "Item",
  price: 10,
  quantity: 3,
  tenantSlug: "shop",
  categories: [],
};

const renderCard = (item: Partial<Product>, picker = false) =>
  render(
    <Card
      item={{ ...listing, acceptedPaymentMethods: ["USDC"], ...item }}
      quickAdd
      showApparelSizePicker={picker}
    />,
    { wrapper: Wrapper },
  );

beforeEach(() => {
  testStore = createAppStore();
  api.fetchProduct.mockReset();
  api.fetchAreas.mockReset().mockResolvedValue(areas);
});

describe("Card quick-add sizes", () => {
  it("uses the complete apparel fallback and labels collar sizes", () => {
    const { rerender } = renderCard({}, true);
    const defaultPicker = screen.getByRole("combobox", { name: "Size" });
    expect(
      Array.from((defaultPicker as HTMLSelectElement).options).map(
        (option) => option.text,
      ),
    ).toEqual(["Size", "XS", "S", "M", "L", "XL", "2XL", "3XL"]);

    rerender(
      <Card
        item={{
          ...listing,
          acceptedPaymentMethods: ["USDC"],
          sizes: ["C14", "C14.5"],
        }}
        quickAdd
        showApparelSizePicker
      />,
    );
    expect(
      screen.getByRole("combobox", { name: "Collar (in)" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "14.5 in" })).toBeInTheDocument();
  });

  it("labels men's suit sizes with the chest and length system", () => {
    renderCard({ sizes: ["38S", "38R", "38L"] }, true);
    expect(
      screen.getByRole("combobox", { name: "Suit size (chest/length)" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "38R" })).toBeInTheDocument();
  });

  it("sends a fashion product with no listed sizes to its page from a grid without a picker", async () => {
    api.fetchProduct.mockResolvedValue({ ...listing, areaId: 7, sizes: [] });
    renderCard({});
    await userEvent.click(screen.getByRole("button", { name: /Add to cart/ }));
    await waitFor(() =>
      expect(screen.getByTestId("path")).toHaveTextContent("/product/1"),
    );
    expect(testStore.getState().cart.products).toHaveLength(0);
  });

  it("still adds a product that needs no size straight from the card", async () => {
    api.fetchProduct.mockResolvedValue({ ...listing, areaId: 9, sizes: [] });
    renderCard({});
    await userEvent.click(screen.getByRole("button", { name: /Add to cart/ }));
    await waitFor(() =>
      expect(testStore.getState().cart.products).toHaveLength(1),
    );
    expect(screen.getByTestId("path")).toHaveTextContent("/");
  });

  const sneaker = {
    areaId: 8,
    sizes: ["EU 40", "EU 41"],
    sizeInventory: { "EU 40": 1, "EU 41": 0 },
    quantity: 1,
  };

  it("marks cards with a size picker so their rows align", () => {
    const { container, unmount } = renderCard({ sizes: ["S", "M"] }, true);
    expect(container.querySelector(".card")).toHaveClass("card--sized");
    unmount();
    const plain = renderCard({}, false);
    expect(plain.container.querySelector(".card")).not.toHaveClass(
      "card--sized",
    );
  });

  it("offers only sizes that still have stock", () => {
    renderCard(sneaker, true);
    const options = screen
      .getAllByRole("option")
      .map((option) => option.textContent);
    expect(options).toContain("EU 40");
    expect(options).not.toContain("EU 41");
  });

  it("records per-size stock on the cart line and stops at it", async () => {
    api.fetchProduct.mockResolvedValue({ ...listing, ...sneaker });
    renderCard(sneaker, true);
    await userEvent.selectOptions(
      screen.getByRole("combobox", { name: "Size" }),
      "EU 40",
    );
    const add = () =>
      userEvent.click(screen.getByRole("button", { name: /Add to cart/ }));
    await add();
    await waitFor(() =>
      expect(testStore.getState().cart.products).toMatchObject([
        { id: 1, size: "EU 40", quantity: 1, sizeStock: 1, productStock: 1 },
      ]),
    );
    await add();
    expect(
      await screen.findByText(/already have all 1 available/),
    ).toBeInTheDocument();
    expect(testStore.getState().cart.products[0]?.quantity).toBe(1);
  });
});
