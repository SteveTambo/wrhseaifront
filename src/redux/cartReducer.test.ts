import { describe, it, expect } from "vitest";
import cartReducer, {
  type CartState,
  addToCart,
  updateQuantity,
  repriceCart,
  removeItem,
  resetCart,
  replaceCart,
} from "./cartReducer";

const baseItem = { id: "p1", title: "Chair", price: 10 };

describe("cartReducer food cart compatibility", () => {
  it("keeps Food items together and replaces a non-food cart when Food is added", () => {
    let state = cartReducer(
      undefined,
      addToCart({
        ...baseItem,
        areaIds: ["fashion-area"],
        areaSlugs: ["fashion"],
        foodAreaId: "food-area",
      }),
    );

    state = cartReducer(
      state,
      addToCart({
        ...baseItem,
        id: "food-1",
        areaIds: ["food-area"],
        areaSlugs: ["food"],
        foodAreaId: "food-area",
      }),
    );

    expect(state.products.map((item) => item.id)).toEqual(["food-1"]);
  });

  it("replaces a Food cart when a non-food item is added", () => {
    let state = cartReducer(
      undefined,
      addToCart({
        ...baseItem,
        areaIds: ["food-area"],
        areaSlugs: ["food"],
        foodAreaId: "food-area",
      }),
    );

    state = cartReducer(
      state,
      addToCart({
        ...baseItem,
        id: "fashion-1",
        areaIds: ["fashion-area"],
        areaSlugs: ["fashion"],
        foodAreaId: "food-area",
      }),
    );

    expect(state.products.map((item) => item.id)).toEqual(["fashion-1"]);
  });
});

describe("cartReducer item defaults and persisted values", () => {
  it("adds a new item with safe defaults for the optional fields", () => {
    const state = cartReducer(undefined, addToCart(baseItem));
    expect(state.products).toEqual([
      {
        id: "p1",
        title: "Chair",
        desc: undefined,
        img: undefined,
        price: 10,
        eventStage: null,
        isConsignment: false,
        supplierWallet: null,
        quantity: 1,
        tenantSlug: null,
        areaIds: [],
      },
    ]);
  });

  it("adds to the existing quantity instead of capping at 1 when added again", () => {
    let state = cartReducer(undefined, addToCart({ ...baseItem, quantity: 2 }));
    state = cartReducer(state, addToCart({ ...baseItem, quantity: 3 }));
    expect(state.products).toHaveLength(1);
    expect(state.products[0].quantity).toBe(5);
  });

  it("reprices a legacy display-system shoe size using its canonical variant", () => {
    let state = cartReducer(
      undefined,
      addToCart({ ...baseItem, size: "US 8.5" }),
    );
    state = cartReducer(
      state,
      repriceCart([{ productId: "p1", size: "EU 42", unitPriceUsdc: 12 }]),
    );
    expect(state.products[0]).toMatchObject({ size: "US 8.5", price: 12 });
  });

  it("refreshes consignment/wallet/area fields on an existing item rather than ignoring the update", () => {
    let state = cartReducer(undefined, addToCart(baseItem));
    state = cartReducer(
      state,
      addToCart({
        ...baseItem,
        isConsignment: true,
        supplierWallet: "wallet123",
        areaIds: ["a1"],
      }),
    );
    expect(state.products[0]).toMatchObject({
      isConsignment: true,
      supplierWallet: "wallet123",
      areaIds: ["a1"],
    });
  });

  it("normalizes malformed area values and refreshes optional fields on an existing item", () => {
    let state = cartReducer(
      undefined,
      addToCart({
        ...baseItem,
        areaIds: null,
        areaSlugs: null,
        acceptedPaymentMethods: ["USDC"],
      } as unknown as Parameters<typeof addToCart>[0]),
    );
    expect(state.products[0].areaIds).toEqual([]);

    state = cartReducer(
      state,
      addToCart({
        ...baseItem,
        areaIds: ["fashion-area"],
        areaSlugs: ["fashion"],
        acceptedPaymentMethods: ["HBX"],
      }),
    );
    expect(state.products[0]).toMatchObject({
      areaIds: ["fashion-area"],
      areaSlugs: ["fashion"],
      acceptedPaymentMethods: ["HBX"],
    });
  });

  it("tolerates malformed area arrays in an already-persisted cart", () => {
    const state = cartReducer(
      {
        products: [
          { id: "legacy", areaIds: null, areaSlugs: null, quantity: 1 },
        ],
      } as unknown as CartState,
      addToCart({ ...baseItem, id: "new-item" }),
    );

    expect(state.products.map((item) => item.id)).toEqual([
      "legacy",
      "new-item",
    ]);
  });
});

describe("cartReducer quote and item actions", () => {
  it("reprices only matching products when the quote contains unrelated items", () => {
    const state = cartReducer(undefined, addToCart(baseItem));
    const repriced = cartReducer(
      state,
      repriceCart([
        { productId: "not-in-cart", unitPriceUsdc: 4, title: "Other" },
        { productId: "p1", unitPriceUsdc: 12, title: "Updated chair" },
      ]),
    );
    expect(repriced.products[0]).toMatchObject({
      price: 12,
      title: "Updated chair",
    });
  });

  it("updateQuantity sets a new quantity for an existing item", () => {
    let state = cartReducer(undefined, addToCart(baseItem));
    state = cartReducer(state, updateQuantity({ id: "p1", quantity: 4 }));
    expect(state.products[0].quantity).toBe(4);
  });

  it("uses the trusted checkout quote to refresh a persisted item's price", () => {
    let state = cartReducer(undefined, addToCart(baseItem));
    state = cartReducer(
      state,
      repriceCart([{ productId: "p1", unitPriceUsdc: 12, title: "New chair" }]),
    );
    expect(state.products[0]).toMatchObject({
      price: 12,
      title: "New chair",
      quantity: 1,
    });
  });

  it("a quote without a title reprices but keeps the item's own title", () => {
    let state = cartReducer(undefined, addToCart(baseItem));
    state = cartReducer(
      state,
      repriceCart([{ productId: "p1", unitPriceUsdc: 9 }]),
    );
    expect(state.products[0]).toMatchObject({
      price: 9,
      title: baseItem.title,
    });
  });

  it("updateQuantity to zero or below removes the item, rather than leaving a 0-quantity row", () => {
    let state = cartReducer(undefined, addToCart(baseItem));
    state = cartReducer(state, updateQuantity({ id: "p1", quantity: 0 }));
    expect(state.products).toEqual([]);
  });

  it("removeItem drops only the matching product", () => {
    let state = cartReducer(undefined, addToCart(baseItem));
    state = cartReducer(state, addToCart({ ...baseItem, id: "p2" }));
    state = cartReducer(state, removeItem("p1"));
    expect(state.products.map((p) => p.id)).toEqual(["p2"]);
  });

  it("resetCart empties the cart", () => {
    let state = cartReducer(undefined, addToCart(baseItem));
    state = cartReducer(state, resetCart());
    expect(state.products).toEqual([]);
  });

  it("replaces the whole cart with a handed-off one", () => {
    const handedOffItem = cartReducer(
      undefined,
      addToCart({ ...baseItem, id: "p2", quantity: 3 }),
    ).products[0];
    const state = cartReducer(undefined, replaceCart([handedOffItem]));
    expect(state.products).toEqual([handedOffItem]);
  });

  it("keeps sizes as separate variants of the same product", () => {
    let state = cartReducer(
      undefined,
      addToCart({ ...baseItem, id: "tee", size: "S" }),
    );
    state = cartReducer(
      state,
      addToCart({ ...baseItem, id: "tee", size: "M", quantity: 2 }),
    );
    expect(
      state.products.map(({ size, quantity }) => ({ size, quantity })),
    ).toEqual([
      { size: "S", quantity: 1 },
      { size: "M", quantity: 2 },
    ]);

    state = cartReducer(
      state,
      updateQuantity({ id: "tee", size: "S", quantity: 3 }),
    );
    state = cartReducer(state, removeItem({ id: "tee", size: "M" }));
    expect(
      state.products.map(({ size, quantity }) => ({ size, quantity })),
    ).toEqual([{ size: "S", quantity: 3 }]);
  });

  it("merges equivalent sneaker sizes selected in different size systems", () => {
    let state = cartReducer(
      undefined,
      addToCart({ ...baseItem, id: "runner", size: "EU 40", quantity: 1 }),
    );
    state = cartReducer(
      state,
      addToCart({ ...baseItem, id: "runner", size: "US 7", quantity: 1 }),
    );
    expect(state.products).toHaveLength(1);
    expect(state.products[0]).toMatchObject({ size: "EU 40", quantity: 2 });
  });

  it("reprices each size variant separately", () => {
    let state = cartReducer(
      undefined,
      addToCart({ ...baseItem, id: "tee", size: "S" }),
    );
    state = cartReducer(
      state,
      addToCart({ ...baseItem, id: "tee", size: "M" }),
    );
    state = cartReducer(
      state,
      repriceCart([
        { productId: "tee", size: "S", unitPriceUsdc: 20 },
        { productId: "tee", size: "M", unitPriceUsdc: 25 },
      ]),
    );
    expect(state.products.map(({ price }) => price)).toEqual([20, 25]);
  });
});

describe("cartReducer reserved seating", () => {
  it("replaces the seats of a reserved-seating item instead of adding to them", () => {
    const item = {
      id: 9,
      title: "Film",
      price: 5,
      admissionKind: "CINEMA",
      cinema: { id: "s1" },
      tenantSlug: "cine",
    };
    let state = cartReducer(
      undefined,
      addToCart({ ...item, seatIds: ["A1", "A2"], quantity: 2 }),
    );
    state = cartReducer(
      state,
      addToCart({ ...item, seatIds: ["B4"], quantity: 1 }),
    );
    expect(state.products).toHaveLength(1);
    expect(state.products[0].seatIds).toEqual(["B4"]);
    expect(state.products[0].quantity).toBe(1);

    state = cartReducer(state, updateQuantity({ id: 9, quantity: 5 }));
    expect(state.products[0].quantity).toBe(1);
  });
});
