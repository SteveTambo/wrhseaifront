// The API caps a page of products at 200 (PAGE_SIZE_MAX in wrhseapi's
// lib/listQuery.ts), so the sitemap and prerenderer page through the catalog
// by cursor rather than asking for it all at once and silently getting 200.
export const CATALOG_PAGE_SIZE = 200;
// 100,000 products. A guard against a cursor that never advances, not a
// size the catalog is expected to reach.
const MAX_PAGES = 500;

type ProductPage = { data?: Array<{ id: number }> };

/**
 * Every public product, page by page. `fetchJson(path)` resolves to the
 * API's `{ data }` body.
 */
export async function fetchAllProducts(
  fetchJson: (path: string) => Promise<ProductPage>,
): Promise<Array<{ id: number }>> {
  const products: Array<{ id: number }> = [];
  let cursor: number | undefined;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const batch: Array<{ id: number }> =
      (
        await fetchJson(
          `/products?pageSize=${CATALOG_PAGE_SIZE}` +
            (cursor ? `&cursor=${cursor}` : ""),
        )
      )?.data || [];
    products.push(...batch);
    if (batch.length < CATALOG_PAGE_SIZE) return products;
    cursor = batch[batch.length - 1].id;
  }
  throw new Error(
    `The catalog has more than ${MAX_PAGES * CATALOG_PAGE_SIZE} products; raise MAX_PAGES.`,
  );
}
