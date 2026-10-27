import { describe, expect, it } from "vitest";
import { createAppStore, persistConfig, rootReducer } from "./store";

describe("redux store", () => {
  it("creates a non-persisted store with the expected reducers", () => {
    const store = createAppStore({ persist: false });
    expect(store.getState()).toEqual({
      cart: { products: [] },
      auth: expect.any(Object),
      wallet: { address: null },
    });
    expect(rootReducer(undefined, { type: "@@test/init" })).toHaveProperty(
      "wallet",
    );
  });

  it("keeps the signed-in account across reloads but never the wallet address", () => {
    expect(persistConfig.whitelist).toEqual(["cart", "auth"]);
    expect(persistConfig.whitelist).not.toContain("wallet");
  });

  it("accepts preloaded state", () => {
    const store = createAppStore({
      persist: false,
      preloadedState: {
        cart: {
          products: [
            {
              id: 1,
              title: "Test",
              price: 2,
              quantity: 1,
              isConsignment: false,
              supplierWallet: null,
              tenantSlug: null,
              areaIds: [],
            },
          ],
        },
        auth: { user: null },
        wallet: { address: "wallet-1" },
      },
    });
    expect(store.getState().wallet.address).toBe("wallet-1");
    expect(store.getState().cart.products[0].id).toBe(1);
  });
});

describe("persisted cart transform", () => {
  const transform = persistConfig.transforms![0];
  const item = {
    id: 1,
    title: "Tee",
    price: 10,
    quantity: 2,
    isConsignment: false,
    supplierWallet: null,
    tenantSlug: null,
    areaIds: [],
  };

  it("passes the cart through on the way out to storage", () => {
    const cart = { products: [item] };
    const state = rootReducer(undefined, { type: "@@test/init" });
    expect(transform.in(cart, "cart", state)).toBe(cart);
  });

  it("rebuilds a saved cart's products on the way back in", () => {
    const restored = transform.out({ products: [item] }, "cart", {}) as {
      products: Array<{ id: number }>;
    };
    expect(restored.products.map((product) => product.id)).toEqual([1]);
  });

  it("starts with an empty cart when the saved one is missing or malformed", () => {
    expect(transform.out(null, "cart", {})).toEqual({ products: [] });
    expect(transform.out({ products: "bad" }, "cart", {})).toEqual({
      products: [],
    });
  });

  it("leaves other persisted keys alone", () => {
    const auth = { user: null };
    expect(transform.out(auth, "auth", {})).toBe(auth);
  });
});
