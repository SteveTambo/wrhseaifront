import { describe, expect, it, vi } from "vitest";
import { CATALOG_PAGE_SIZE, fetchAllProducts } from "./catalogPages";

// A fake API that serves `total` products newest first and clamps the page
// size the way wrhseapi does.
/** @param {number} total */
function fakeApi(total) {
  const all = Array.from({ length: total }, (_, i) => ({ id: total - i }));
  return vi.fn(async (path) => {
    const query = new URLSearchParams(path.split("?")[1]);
    const size = Math.min(Number(query.get("pageSize")), 200);
    const cursor = query.get("cursor");
    const start = cursor
      ? all.findIndex((p) => p.id === Number(cursor)) + 1
      : 0;
    return { data: all.slice(start, start + size) };
  });
}

describe("fetchAllProducts", () => {
  it("collects a catalog larger than one capped page", async () => {
    const fetchJson = fakeApi(450);
    const products = await fetchAllProducts(fetchJson);
    expect(products).toHaveLength(450);
    expect(new Set(products.map((p) => p.id)).size).toBe(450);
    expect(fetchJson.mock.calls.map(([path]) => path)).toEqual([
      `/products?pageSize=${CATALOG_PAGE_SIZE}`,
      `/products?pageSize=${CATALOG_PAGE_SIZE}&cursor=251`,
      `/products?pageSize=${CATALOG_PAGE_SIZE}&cursor=51`,
    ]);
  });

  it("stops on an empty page when the catalog is an exact multiple", async () => {
    const fetchJson = fakeApi(400);
    expect(await fetchAllProducts(fetchJson)).toHaveLength(400);
    expect(fetchJson).toHaveBeenCalledTimes(3);
  });

  it("handles a small catalog in one request", async () => {
    const fetchJson = fakeApi(3);
    expect(await fetchAllProducts(fetchJson)).toHaveLength(3);
    expect(fetchJson).toHaveBeenCalledTimes(1);
  });

  it("gives up instead of looping on a cursor that never advances", async () => {
    const stuck = vi.fn(async () => ({
      data: Array.from({ length: CATALOG_PAGE_SIZE }, () => ({ id: 1 })),
    }));
    await expect(fetchAllProducts(stuck)).rejects.toThrow(/raise MAX_PAGES/);
  });
});
