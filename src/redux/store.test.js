// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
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

  it("does not persist the wallet address across sessions", () => {
    expect(persistConfig.whitelist).toEqual(["cart"]);
  });

  it("accepts preloaded state", () => {
    const store = createAppStore({
      persist: false,
      preloadedState: {
        cart: { products: [{ id: 1, title: "Test", price: 2, quantity: 1 }] },
        auth: { user: null, loading: false },
        wallet: { address: "wallet-1" },
      },
    });
    expect(store.getState().wallet.address).toBe("wallet-1");
    expect(store.getState().cart.products[0].id).toBe(1);
  });
});
