// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { afterEach, describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { updateProductPriceAndQuantityCaches } from "./productCache";

describe("updateProductPriceAndQuantityCaches", () => {
  let client;

  afterEach(() => client?.clear());

  it("updates merchant, catalog, and product detail figures immediately", async () => {
    client = new QueryClient();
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
    expect(
      client.getQueryData(["merchant-products-overview"]).products[0],
    ).toEqual(expected);
    expect(
      client.getQueryData(["merchant-products-overview"]).productsSharedByMe[0],
    ).toEqual(expected);
    expect(
      client.getQueryData(["merchant-products-overview", "bandana"])
        .products[0],
    ).toEqual(expected);
    expect(
      client.getQueryData([
        "products",
        "featured",
        { tenantSlug: "store-a" },
      ])[0],
    ).toEqual(expected);
    expect(client.getQueryData(["product", "7", {}])).toEqual(expected);
    expect(
      client.getQueryData(["products", "infinite", { areaSlug: "fashion" }])
        .pages[0][0],
    ).toEqual(expected);
    expect(
      client.getQueryData(["merchant-products-overview"]).sharedProducts[0],
    ).toEqual({ id: 9, price: 4, quantity: 2 });
  });
});
