// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
const patchProductList = (products, productId, changes) => {
  if (products?.pages) {
    return {
      ...products,
      pages: products.pages.map((page) =>
        patchProductList(page, productId, changes),
      ),
    };
  }
  if (!Array.isArray(products)) return products;
  return products.map((product) =>
    String(product.id) === String(productId)
      ? { ...product, ...changes }
      : product,
  );
};

// Keep every already-rendered product figure in sync as soon as the API
// confirms a price/quantity edit. Cancel older reads first so a request that
// started before the save cannot put stale values back into the cache.
export async function updateProductPriceAndQuantityCaches(
  client,
  productId,
  { price, quantity },
) {
  const isProductDetail = (query) =>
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
      if (!overview) return overview;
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
    product && typeof product === "object"
      ? { ...product, ...changes }
      : product,
  );
}
