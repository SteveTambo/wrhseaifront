import type { Query, QueryClient } from "@tanstack/react-query";

type CacheRecord = Record<string, unknown>;

interface ProductChanges {
  price: number | null;
  quantity: number | null | undefined;
}

function isRecord(value: unknown): value is CacheRecord {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

const patchProductList = (
  products: unknown,
  productId: string | number,
  changes: ProductChanges,
): unknown => {
  if (isRecord(products) && Array.isArray(products.pages)) {
    return {
      ...products,
      pages: products.pages.map((page) =>
        patchProductList(page, productId, changes),
      ),
    };
  }
  if (!Array.isArray(products)) return products;
  return products.map((product) => {
    if (!isRecord(product)) return product;
    const id = product.id;
    return (typeof id === "string" || typeof id === "number") &&
      String(id) === String(productId)
      ? { ...product, ...changes }
      : product;
  });
};

// Keep every already-rendered product figure in sync as soon as the API
// confirms a price/quantity edit. Cancel older reads first so a request that
// started before the save cannot put stale values back into the cache.
export async function updateProductPriceAndQuantityCaches(
  client: QueryClient,
  productId: string | number,
  { price, quantity }: ProductChanges,
) {
  const isProductDetail = (query: Query) =>
    query.queryKey[0] === "product" &&
    String(query.queryKey[1]) === String(productId);

  await Promise.all([
    client.cancelQueries({ queryKey: ["merchant-products-overview"] }),
    client.cancelQueries({ queryKey: ["products"] }),
    client.cancelQueries({ predicate: isProductDetail }),
  ]);

  const changes = { price, quantity };
  client.setQueriesData(
    { queryKey: ["merchant-products-overview"] },
    (overview) => {
      if (!isRecord(overview)) return overview;
      return {
        ...overview,
        products: patchProductList(overview.products, productId, changes),
        productsSharedByMe: patchProductList(
          overview.productsSharedByMe,
          productId,
          changes,
        ),
      };
    },
  );
  client.setQueriesData({ queryKey: ["products"] }, (products) =>
    patchProductList(products, productId, changes),
  );
  client.setQueriesData({ predicate: isProductDetail }, (product) =>
    isRecord(product) ? { ...product, ...changes } : product,
  );
}
