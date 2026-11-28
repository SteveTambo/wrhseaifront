import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { Provider } from "react-redux";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Card from "./Card";
import type { Product } from "../../api/marketplaceApi";
import { createAppStore } from "../../redux/store";
import type { CartItem } from "../../redux/cartReducer";
import { useToasts } from "../../lib/toastStore";
import { remainingStock } from "../../pages/Product/useProductCartActions";

const api = vi.hoisted(() => ({
  fetchProduct: vi.fn(),
  fetchAreas: vi.fn(),
}));
vi.mock("../../api/marketplaceApi", () => api);

const LocationProbe = () => (
  <span data-testid="path">{useLocation().pathname}</span>
);

const ToastProbe = () => (
  <div data-testid="toasts">
    {useToasts().map((toast) => (
      <p key={toast.id}>{toast.message}</p>
    ))}
  </div>
);

const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <Provider store={testStore}>
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter>
        <LocationProbe />
        <ToastProbe />
        {children}
      </MemoryRouter>
    </QueryClientProvider>
  </Provider>
);

let testStore = createAppStore();
beforeEach(() => {
  testStore = createAppStore();
  api.fetchProduct.mockReset();
  api.fetchAreas.mockReset().mockResolvedValue([]);
});

type CardTestProduct = Product & {
  img?: string | null;
  img2?: string | null;
  admissionKind?: string | null;
  isNew?: boolean;
};

const renderCard = (
  item: Partial<CardTestProduct> = {},
  showApparelSizePicker = false,
) =>
  render(
    <Card
      item={{
        id: 1,
        title: "Hoodie",
        price: 10,
        quantity: 1,
        acceptedPaymentMethods: ["USDC"],
        ...item,
      }}
      quickAdd
      showApparelSizePicker={showApparelSizePicker}
    />,
    { wrapper: Wrapper },
  );

describe("Card cinema badge", () => {
  it("marks a screening with the purple and black badge", () => {
    const { container } = renderCard({ admissionKind: "CINEMA" });
    expect(container.querySelector(".stageBadge--cinema")).toHaveTextContent(
      "Screening",
    );
  });

  it("does not badge ordinary products as screenings", () => {
    const { container } = renderCard({ isNew: true });
    expect(container.querySelector(".stageBadge--cinema")).toBeNull();
  });
});

describe("Card hover image", () => {
  it("renders a hover image only for a distinct second photo", () => {
    const { container } = renderCard({ img: "front.jpg", img2: "back.jpg" });
    expect(container.querySelector(".secondImg")).toHaveAttribute(
      "src",
      "back.jpg",
    );
  });

  it("offers responsive Cloudinary variants without changing the fallback URL", () => {
    const { container } = renderCard({
      img: "https://res.cloudinary.com/demo/image/upload/v1/products/front.jpg",
    });
    const image = container.querySelector(".mainImg");
    if (!image) throw new Error("Expected the main product image.");
    expect(image).toHaveAttribute(
      "src",
      "https://res.cloudinary.com/demo/image/upload/w_400,q_auto,f_auto/v1/products/front.jpg",
    );
    expect(image).toHaveAttribute("sizes", "195px");
    expect(image.getAttribute("srcset")).toContain("w_240");
    expect(image.getAttribute("srcset")).toContain("w_400");
  });

  it("does not add a misleading srcset for non-Cloudinary images", () => {
    const { container } = renderCard({ img: "https://example.com/front.jpg" });
    expect(container.querySelector(".mainImg")).not.toHaveAttribute("srcset");
  });

  it("prioritizes initial viewport images and keeps later cards lazy", () => {
    const { container, rerender } = renderCard({ img: "front.jpg" });
    let image = container.querySelector(".mainImg");
    expect(image).toHaveAttribute("loading", "lazy");
    expect(image).toHaveAttribute("decoding", "async");

    rerender(
      <Card
        item={{ id: 1, title: "Hoodie", price: 10, img: "front.jpg" }}
        priority
      />,
    );
    image = container.querySelector(".mainImg");
    expect(image).toHaveAttribute("loading", "eager");
    expect(image).toHaveAttribute("fetchpriority", "high");
  });

  it.each([
    ["no second photo", { img: "front.jpg", img2: null }],
    ["the same photo twice", { img: "front.jpg", img2: "front.jpg" }],
  ] as const)("skips the hover image when there is %s", (_label, item) => {
    const { container } = renderCard(item);
    expect(container.querySelector(".secondImg")).toBeNull();
    expect(container.querySelector(".mainImg")).toHaveAttribute(
      "src",
      "front.jpg",
    );
  });
});

describe("Card add to cart", () => {
  const fullProduct = {
    id: 1,
    title: "Hoodie",
    price: 10,
    quantity: 3,
    tenantSlug: "shop",
    categories: [],
  };

  it("adds a simple product without leaving the page", async () => {
    api.fetchProduct.mockResolvedValue(fullProduct);
    renderCard({ tenantSlug: "shop" });
    await userEvent.click(screen.getByRole("button", { name: /Add to cart/ }));
    await waitFor(() =>
      expect(testStore.getState().cart.products).toHaveLength(1),
    );
    expect(testStore.getState().cart.products[0]).toMatchObject({
      id: 1,
      quantity: 1,
      tenantSlug: "shop",
    });
  });

  it("offers options instead of adding when a size is needed", () => {
    renderCard({ sizes: ["S", "M"] });
    expect(
      screen.getByRole("button", { name: /Choose options/ }),
    ).toBeInTheDocument();
  });

  it("shows standard Fashion sizes and adds the selected 2XL size", async () => {
    api.fetchProduct.mockResolvedValue(fullProduct);
    renderCard({ tenantSlug: "shop" }, true);

    const sizeSelect = screen.getByRole("combobox", { name: "Size" });
    expect(
      Array.from((sizeSelect as HTMLSelectElement).options).map(
        (option) => option.text,
      ),
    ).toEqual(["Size", "XS", "S", "M", "L", "XL", "2XL", "3XL"]);

    const add = screen.getByRole("button", { name: /Add to cart/ });
    expect(add).toBeEnabled();
    await userEvent.selectOptions(sizeSelect, "XXL");
    await userEvent.click(add);

    await waitFor(() =>
      expect(testStore.getState().cart.products).toMatchObject([
        { id: 1, tenantSlug: "shop", quantity: 1, size: "XXL" },
      ]),
    );
    expect(screen.getByTestId("path")).toHaveTextContent("/");
  });

  it("hides the button for sold-out products and tickets", () => {
    const { unmount } = renderCard({ quantity: 0 });
    expect(screen.queryByRole("button", { name: /Add to cart/ })).toBeNull();
    unmount();
    renderCard({ admissionKind: "CINEMA" });
    expect(screen.queryByRole("button", { name: /Add to cart/ })).toBeNull();
  });

  const otherStoreItem = {
    ...fullProduct,
    id: 9,
    tenantSlug: "other",
    quantity: 1,
  };

  it("another store's cart asks before replacing it, and stays on the page", async () => {
    api.fetchProduct.mockResolvedValue(fullProduct);
    renderCard({ tenantSlug: "shop" });
    testStore.dispatch({ type: "cart/addToCart", payload: otherStoreItem });
    await userEvent.click(screen.getByRole("button", { name: /Add to cart/ }));
    expect(await screen.findByText("Start a new cart?")).toBeInTheDocument();
    expect(testStore.getState().cart.products).toHaveLength(1);
    expect(screen.getByTestId("path")).toHaveTextContent("/");

    await userEvent.click(
      screen.getByRole("button", { name: "Start new cart" }),
    );
    await waitFor(() =>
      expect(testStore.getState().cart.products).toMatchObject([
        { id: 1, tenantSlug: "shop", quantity: 1 },
      ]),
    );
    expect(screen.getByTestId("path")).toHaveTextContent("/");
  });

  it("keeping the current cart leaves it untouched", async () => {
    api.fetchProduct.mockResolvedValue(fullProduct);
    renderCard({ tenantSlug: "shop" });
    testStore.dispatch({ type: "cart/addToCart", payload: otherStoreItem });
    await userEvent.click(screen.getByRole("button", { name: /Add to cart/ }));
    await userEvent.click(
      await screen.findByRole("button", { name: "Keep current cart" }),
    );
    expect(testStore.getState().cart.products).toMatchObject([{ id: 9 }]);
    expect(screen.getByTestId("path")).toHaveTextContent("/");
  });

  it("a screening in the cart explains itself instead of navigating", async () => {
    api.fetchProduct.mockResolvedValue(fullProduct);
    renderCard({ tenantSlug: "shop" });
    testStore.dispatch({
      type: "cart/addToCart",
      payload: { ...otherStoreItem, admissionKind: "CINEMA" },
    });
    await userEvent.click(screen.getByRole("button", { name: /Add to cart/ }));
    await waitFor(() => expect(api.fetchProduct).toHaveBeenCalled());
    expect(testStore.getState().cart.products).toHaveLength(1);
    expect(screen.getByTestId("path")).toHaveTextContent("/");
  });

  it("a product with sizes opens its page instead of adding", async () => {
    renderCard({ sizes: ["S", "M"] });
    await userEvent.click(
      screen.getByRole("button", { name: /Choose options/ }),
    );
    await waitFor(() =>
      expect(screen.getByTestId("path")).toHaveTextContent("/product/1"),
    );
    expect(testStore.getState().cart.products).toHaveLength(0);
  });

  it("repeated taps stop at stock instead of overshooting", async () => {
    api.fetchProduct.mockResolvedValue({ ...fullProduct, quantity: 2 });
    renderCard({ tenantSlug: "shop", quantity: 2 });
    const add = () =>
      userEvent.click(screen.getByRole("button", { name: /Add to cart/ }));
    await add();
    await waitFor(() =>
      expect(testStore.getState().cart.products[0]?.quantity).toBe(1),
    );
    await add();
    await waitFor(() =>
      expect(testStore.getState().cart.products[0]?.quantity).toBe(2),
    );
    // Stock is 2: a third and fourth tap change nothing and say why.
    await add();
    await add();
    expect(
      await screen.findAllByText(/already have all 2 available/),
    ).not.toHaveLength(0);
    expect(testStore.getState().cart.products).toMatchObject([
      { id: 1, quantity: 2 },
    ]);
  });

  it("counts the same product across sizes towards its stock", () => {
    const line = (size: string, quantity: number) =>
      ({ id: 5, size, quantity }) as CartItem;
    expect(remainingStock([line("S", 2), line("M", 1)], 5, 4)).toBe(1);
    expect(remainingStock([line("S", 5)], 5, 4)).toBe(0);
    expect(remainingStock([line("S", 2)], 6, 4)).toBe(4);
  });

  it("shows no button unless the grid opts in", () => {
    render(<Card item={{ id: 1, title: "Hoodie", price: 10, quantity: 3 }} />, {
      wrapper: Wrapper,
    });
    expect(screen.queryByRole("button", { name: /Add to cart/ })).toBeNull();
  });
});

describe("Card size validation", () => {
  it("explains when a size-picker card is added without a selected size", async () => {
    renderCard({ sizes: ["S", "M"] }, true);

    const add = screen.getByRole("button", { name: /Add to cart/ });
    expect(add).toBeEnabled();
    await userEvent.click(add);

    expect(screen.getByTestId("toasts")).toHaveTextContent("Choose a size");
    expect(api.fetchProduct).not.toHaveBeenCalled();
    expect(testStore.getState().cart.products).toHaveLength(0);
  });
});
