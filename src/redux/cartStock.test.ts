import { describe, it, expect } from "vitest";
import cartReducer, {
  type CartState,
  addToCart,
  updateQuantity,
  replaceCart,
} from "./cartReducer";

const baseItem = { id: "p1", title: "Chair", price: 10 };

describe("cartReducer stock cap", () => {
  const qtyOf = (state: CartState) =>
    state.products.map((item) => [item.size ?? "", item.quantity]);

  it("clamps repeated adds to the size stock", () => {
    let state = cartReducer(
      undefined,
      addToCart({ ...baseItem, size: "42", sizeStock: 2, quantity: 2 }),
    );
    state = cartReducer(
      state,
      addToCart({ ...baseItem, size: "42", sizeStock: 2, quantity: 3 }),
    );
    expect(state.products[0].quantity).toBe(2);
  });

  it("clamps a new line to the size stock and ignores zero stock", () => {
    const state = cartReducer(
      undefined,
      addToCart({ ...baseItem, size: "42", sizeStock: 3, quantity: 9 }),
    );
    expect(state.products[0].quantity).toBe(3);
    const zero = cartReducer(
      undefined,
      addToCart({ ...baseItem, size: "42", sizeStock: 0, quantity: 2 }),
    );
    expect(zero.products[0].quantity).toBe(2);
  });

  it("keeps summed quantity across sizes within the product stock", () => {
    let state = cartReducer(
      undefined,
      addToCart({
        ...baseItem,
        size: "40",
        sizeStock: 5,
        productStock: 4,
        quantity: 3,
      }),
    );
    state = cartReducer(
      state,
      addToCart({
        ...baseItem,
        size: "41",
        sizeStock: 5,
        productStock: 4,
        quantity: 3,
      }),
    );
    expect(qtyOf(state)).toEqual([
      ["40", 3],
      ["41", 1],
    ]);
    state = cartReducer(
      state,
      updateQuantity({ id: "p1", size: "40", quantity: 9 }),
    );
    expect(qtyOf(state)).toEqual([
      ["40", 3],
      ["41", 1],
    ]);
  });

  it("caps ticket and food quantities by product stock", () => {
    let state = cartReducer(
      undefined,
      addToCart({
        ...baseItem,
        id: "t1",
        eventStage: "MAIN",
        productStock: 2,
        quantity: 1,
      }),
    );
    state = cartReducer(
      state,
      addToCart({
        ...baseItem,
        id: "t1",
        eventStage: "MAIN",
        productStock: 2,
        quantity: 5,
      }),
    );
    expect(state.products[0].quantity).toBe(2);

    let food = cartReducer(
      undefined,
      addToCart({
        ...baseItem,
        id: "f1",
        areaSlugs: ["food"],
        productStock: 3,
        quantity: 2,
      }),
    );
    food = cartReducer(food, updateQuantity({ id: "f1", quantity: 10 }));
    expect(food.products[0].quantity).toBe(3);
  });

  it("leaves quantities alone when stock is unknown", () => {
    let state = cartReducer(undefined, addToCart({ ...baseItem, quantity: 4 }));
    state = cartReducer(state, updateQuantity({ id: "p1", quantity: 40 }));
    expect(state.products[0].quantity).toBe(40);
  });

  it("refreshes stale stock on re-add and clamps to the new figure", () => {
    let state = cartReducer(
      undefined,
      addToCart({ ...baseItem, productStock: 10, quantity: 5 }),
    );
    state = cartReducer(
      state,
      addToCart({ ...baseItem, productStock: 3, quantity: 1 }),
    );
    expect(state.products[0].productStock).toBe(3);
    expect(state.products[0].quantity).toBe(3);
  });

  it("does not touch seat counts", () => {
    const state = cartReducer(
      undefined,
      addToCart({
        ...baseItem,
        id: "c1",
        admissionKind: "CINEMA",
        productStock: 1,
        seatIds: ["A1", "A2", "A3"],
        quantity: 3,
      }),
    );
    expect(state.products[0].quantity).toBe(3);
  });

  it("clamps a replaced cart", () => {
    const state = cartReducer(
      undefined,
      replaceCart([
        {
          ...baseItem,
          quantity: 9,
          productStock: 2,
          isConsignment: false,
          supplierWallet: null,
          tenantSlug: null,
          areaIds: [],
        },
      ]),
    );
    expect(state.products[0].quantity).toBe(2);
  });
});
