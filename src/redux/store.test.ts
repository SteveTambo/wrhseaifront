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
