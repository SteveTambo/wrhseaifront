import React from "react";
import { describe, expect, it, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { Provider } from "react-redux";
import { useProductCartActions } from "./useProductCartActions";
import { createAppStore } from "../../redux/store";
import type { CartItem } from "../../redux/cartReducer";
import type { ProductViewData } from "./ProductPageView";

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

function setup(qty: number, cartProducts: CartItem[]) {
  for (const item of cartProducts)
    store.dispatch({ type: "cart/addToCart", payload: item });
  const { result } = renderHook(
    () =>
      useProductCartActions({
        data: PRODUCT,
        productAreaSlugs: [],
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
        hasSeating: false,
      }),
    {
      wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
    },
  );
  return result;
}

describe("product page add to cart and stock", () => {
  it("adds only what stock still allows when some is already in the cart", () => {
    const actions = setup(3, [inCart(2)]);
    act(() => actions.current.handleAddToCart());
    // Stock is 3 and 2 are in the cart, so the requested 3 becomes 1.
    expect(store.getState().cart.products[0].quantity).toBe(3);
  });

  it("changes nothing once the whole stock is already in the cart", () => {
    const actions = setup(1, [inCart(3)]);
    act(() => actions.current.handleAddToCart());
    act(() => actions.current.handleAddToCart());
    expect(store.getState().cart.products[0].quantity).toBe(3);
  });
});
