// The API caps a page of products at 200 (PAGE_SIZE_MAX in wrhseapi's
// lib/listQuery.ts), so the sitemap and prerenderer page through the catalog
// by cursor rather than asking for it all at once and silently getting 200.
export const CATALOG_PAGE_SIZE = 200;
// 100,000 products. A guard against a cursor that never advances, not a
// size the catalog is expected to reach.
const MAX_PAGES = 500;

/**
 * Every public product, page by page. `fetchJson(path)` resolves to the
 * API's `{ data }` body.
 * @param {(path: string) => Promise<{ data?: Array<{ id: number }> }>} fetchJson
 */
export async function fetchAllProducts(fetchJson) {
  /** @type {Array<{ id: number }>} */
  const products = [];
  /** @type {number | undefined} */
  let cursor;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    /** @type {Array<{ id: number }>} */
    const batch =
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
