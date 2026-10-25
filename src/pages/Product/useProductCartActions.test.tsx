import React from "react";
import { describe, expect, it, beforeEach, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { Provider } from "react-redux";
import "../../i18n";
import {
  remainingSizeStock,
  useProductCartActions,
} from "./useProductCartActions";
import { createAppStore } from "../../redux/store";
import type { CartItem } from "../../redux/cartReducer";
import type { ProductViewData } from "./ProductPageView";

const toast = vi.hoisted(() => ({ showToast: vi.fn() }));
vi.mock("../../lib/toastStore", () => toast);

const PRODUCT = {
  id: 42,
  title: "Hoodie",
  price: 10,
  quantity: 3,
  tenantSlug: "acme",
  categories: [],
} as unknown as ProductViewData;

let store = createAppStore();
beforeEach(() => {
  store = createAppStore();
  toast.showToast.mockClear();
});

const inCart = (quantity: number) =>
  ({
    id: 42,
    title: "Hoodie",
    price: 10,
    quantity,
    tenantSlug: "acme",
    areaIds: [],
    isConsignment: false,
    supplierWallet: null,
  }) as CartItem;

function setup(
  qty: number,
  cartProducts: CartItem[],
  options: {
    data?: ProductViewData;
    productAreaSlugs?: string[];
    hasSeating?: boolean;
  } = {},
) {
  for (const item of cartProducts)
    store.dispatch({ type: "cart/addToCart", payload: item });
  const { result } = renderHook(
    () =>
      useProductCartActions({
        data: options.data ?? PRODUCT,
        productAreaSlugs: options.productAreaSlugs ?? [],
        foodAreaId: null,
        seatIds: [],
        setSeatIds: () => {},
        qty,
        setQty: () => {},
        maxQty: 3,
        areaMetadataReady: true,
        cartProducts,
        setPendingCartProduct: () => {},
        pendingCartProduct: null,
        hasSeating: options.hasSeating ?? false,
      }),
    {
      wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
    },
  );
  return result;
}

describe("product page add to cart and stock", () => {
  it("counts the same shoe size across display systems", () => {
    const cartProducts = [
      { ...inCart(1), size: "EU 40" },
      { ...inCart(1), size: "US 7" },
    ];
    expect(remainingSizeStock(cartProducts, 42, "UK 6.5", 3)).toBe(1);
  });

  it("caps a sneaker add at that size's stock across display systems", () => {
    const actions = setup(2, [{ ...inCart(1), size: "EU 40" }], {
      data: {
        ...PRODUCT,
        sizes: ["EU 40"],
        sizeInventory: { "EU 40": 2 },
      },
      productAreaSlugs: ["sneakers"],
    });

    act(() => actions.current.handleAddToCart("UK 6.5", "EU 40"));

    expect(store.getState().cart.products[0]).toMatchObject({
      size: "EU 40",
      quantity: 2,
      sizeStock: 2,
      productStock: 3,
    });
  });

  it("adds only what stock still allows when some is already in the cart", () => {
    const actions = setup(3, [inCart(2)]);
    act(() => actions.current.handleAddToCart());
    // Stock is 3 and 2 are in the cart, so the requested 3 becomes 1.
    expect(store.getState().cart.products[0]).toMatchObject({
      quantity: 3,
      productStock: 3,
    });
  });

  it("changes nothing once the whole stock is already in the cart", () => {
    const actions = setup(1, [inCart(3)]);
    act(() => actions.current.handleAddToCart());
    act(() => actions.current.handleAddToCart());
    expect(store.getState().cart.products[0].quantity).toBe(3);
  });

  it("shows an error when a sneaker is added without choosing a shoe size", () => {
    const actions = setup(1, [], {
      data: { ...PRODUCT, sizes: ["EU 40"] },
      productAreaSlugs: ["sneakers"],
    });

    act(() => actions.current.handleAddToCart());

    expect(toast.showToast).toHaveBeenCalledWith("Choose a shoe size", "error");
    expect(store.getState().cart.products).toHaveLength(0);
  });

  it("requires a size for fashion products with fallback sizes", () => {
    const actions = setup(1, [], {
      data: { ...PRODUCT, sizes: [] },
      productAreaSlugs: ["fashion"],
    });

    act(() => actions.current.handleAddToCart());

    expect(toast.showToast).toHaveBeenCalledWith("Choose a size", "error");
    expect(store.getState().cart.products).toHaveLength(0);
  });

  it("explains that seats must be picked before adding a seated product", () => {
    const actions = setup(1, [], { hasSeating: true });

    act(() => actions.current.handleAddToCart());

    expect(toast.showToast).toHaveBeenCalledWith(
      "Pick your seats first.",
      "info",
    );
    expect(store.getState().cart.products).toHaveLength(0);
  });
});
