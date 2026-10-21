import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { Provider } from "react-redux";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import Card from "./Card";
import type { Product } from "../../api/marketplaceApi";
import { createAppStore } from "../../redux/store";

const api = vi.hoisted(() => ({
  fetchProduct: vi.fn(),
  fetchAreas: vi.fn(),
}));
vi.mock("../../api/marketplaceApi", () => api);

const Wrapper = ({ children }: { children: React.ReactNode }) => (
  <Provider store={testStore}>
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter>{children}</MemoryRouter>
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

const renderCard = (item: Partial<CardTestProduct> = {}) =>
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

  it("hides the button for sold-out products and tickets", () => {
    const { unmount } = renderCard({ quantity: 0 });
    expect(screen.queryByRole("button")).toBeNull();
    unmount();
    renderCard({ admissionKind: "CINEMA" });
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("does not mix stores: another store's cart sends you to the product", async () => {
    api.fetchProduct.mockResolvedValue(fullProduct);
    renderCard({ tenantSlug: "shop" });
    testStore.dispatch({
      type: "cart/addToCart",
      payload: { ...fullProduct, id: 9, tenantSlug: "other", quantity: 1 },
    });
    await userEvent.click(screen.getByRole("button", { name: /Add to cart/ }));
    await waitFor(() => expect(api.fetchProduct).toHaveBeenCalled());
    expect(testStore.getState().cart.products).toHaveLength(1);
  });

  it("shows no button unless the grid opts in", () => {
    render(<Card item={{ id: 1, title: "Hoodie", price: 10, quantity: 3 }} />, {
      wrapper: Wrapper,
    });
    expect(screen.queryByRole("button")).toBeNull();
  });
});
