import { afterEach, describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { updateProductPriceAndQuantityCaches } from "./productCache";

describe("updateProductPriceAndQuantityCaches", () => {
  /** @type {QueryClient | undefined} */
  let client;

  afterEach(() => client?.clear());

  it("updates merchant, catalog, and product detail figures immediately", async () => {
    client = new QueryClient();
    const queryClient = client;
    const oldProduct = { id: 7, title: "Bandana", price: 12, quantity: 8 };
    client.setQueryData(["merchant-products-overview"], {
      products: [oldProduct],
      sharedProducts: [{ id: 9, price: 4, quantity: 2 }],
      productsSharedByMe: [oldProduct],
    });
    client.setQueryData(["merchant-products-overview", "bandana"], {
      products: [oldProduct],
      sharedProducts: [],
      productsSharedByMe: [],
    });
    client.setQueryData(
      ["products", "featured", { tenantSlug: "store-a" }],
      [oldProduct],
    );
    client.setQueryData(["products", "infinite", { areaSlug: "fashion" }], {
      pages: [[oldProduct]],
      pageParams: [null],
    });
    client.setQueryData(["product", "7", {}], oldProduct);

    await updateProductPriceAndQuantityCaches(client, 7, {
      price: 18.5,
      quantity: 3,
    });

    const expected = { ...oldProduct, price: 18.5, quantity: 3 };
    /** @type {(key: readonly unknown[]) => Record<string, unknown>} */
    const getOverview = (key) => {
      const data = /** @type {Record<string, unknown> | undefined} */ (
        queryClient.getQueryData(key)
      );
      if (!data) throw new Error("Expected merchant overview query data");
      return data;
    };
    /** @type {(key: readonly unknown[]) => Array<Record<string, unknown>>} */
    const getProducts = (key) => {
      const data = /** @type {Array<Record<string, unknown>> | undefined} */ (
        queryClient.getQueryData(key)
      );
      if (!data) throw new Error("Expected product query data");
      return data;
    };
    expect(getOverview(["merchant-products-overview"]).products).toEqual([
      expected,
    ]);
    expect(
      getOverview(["merchant-products-overview"]).productsSharedByMe,
    ).toEqual([expected]);
    expect(
      getOverview(["merchant-products-overview", "bandana"]).products,
    ).toEqual([expected]);
    expect(
      getProducts(["products", "featured", { tenantSlug: "store-a" }]),
    ).toEqual([expected]);
    expect(queryClient.getQueryData(["product", "7", {}])).toEqual(expected);
    expect(
      getOverview(["products", "infinite", { areaSlug: "fashion" }]).pages,
    ).toEqual([[expected]]);
    expect(getOverview(["merchant-products-overview"]).sharedProducts).toEqual([
      { id: 9, price: 4, quantity: 2 },
    ]);
  });
});
