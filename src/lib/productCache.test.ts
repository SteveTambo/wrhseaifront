import { afterEach, describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { updateProductPriceAndQuantityCaches } from "./productCache";

describe("updateProductPriceAndQuantityCaches", () => {
  let client: QueryClient | undefined;

  afterEach(() => client?.clear());

  it("updates merchant, catalog, and product detail figures immediately", async () => {
    client = new QueryClient();
    const queryClient = client;
    const owner = { id: "1" as const };
    const oldProduct = {
      id: 7,
      title: "Bandana",
      price: 12,
      discountPercent: 0,
      quantity: 8,
    };
    client.setQueryData(["merchant-products-overview", { accountId: "1" }], {
      products: [oldProduct],
      sharedProducts: [{ id: 9, price: 4, quantity: 2 }],
      productsSharedByMe: [oldProduct],
    });
    client.setQueryData(
      ["merchant-products-overview", "bandana", { accountId: "1" }],
      {
        products: [oldProduct],
        sharedProducts: [],
        productsSharedByMe: [],
      },
    );
    client.setQueryData(
      ["products", "featured", { tenantSlug: "store-a" }],
      [oldProduct],
    );
    client.setQueryData(["products", "infinite", { areaSlug: "fashion" }], {
      pages: [[oldProduct]],
      pageParams: [null],
    });
    client.setQueryData(["product", "7", {}], oldProduct);

    await updateProductPriceAndQuantityCaches(
      client,
      7,
      {
        price: 18.5,
        discountPercent: 25,
        quantity: 3,
      },
      owner,
    );

    const expected = {
      ...oldProduct,
      price: 18.5,
      discountPercent: 25,
      quantity: 3,
    };
    const getOverview = (key: readonly unknown[]): Record<string, unknown> => {
      const data = queryClient.getQueryData<Record<string, unknown>>(key);
      if (!data) throw new Error("Expected merchant overview query data");
      return data;
    };
    const getProducts = (
      key: readonly unknown[],
    ): Array<Record<string, unknown>> => {
      const data =
        queryClient.getQueryData<Array<Record<string, unknown>>>(key);
      if (!data) throw new Error("Expected product query data");
      return data;
    };
    expect(
      getOverview(["merchant-products-overview", { accountId: "1" }]).products,
    ).toEqual([expected]);
    expect(
      getOverview(["merchant-products-overview", { accountId: "1" }])
        .productsSharedByMe,
    ).toEqual([expected]);
    expect(
      getOverview(["merchant-products-overview", "bandana", { accountId: "1" }])
        .products,
    ).toEqual([expected]);
    expect(
      getProducts(["products", "featured", { tenantSlug: "store-a" }]),
    ).toEqual([expected]);
    expect(queryClient.getQueryData(["product", "7", {}])).toEqual(expected);
    expect(
      getOverview(["products", "infinite", { areaSlug: "fashion" }]).pages,
    ).toEqual([[expected]]);
    expect(
      getOverview(["merchant-products-overview", { accountId: "1" }])
        .sharedProducts,
    ).toEqual([{ id: 9, price: 4, quantity: 2 }]);
  });
});
