import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const mocks = {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
    patch: vi.fn(),
  };
  return {
    ...mocks,
    client: {
      ...mocks,
      interceptors: { response: { use: vi.fn() } },
    },
  };
});

vi.mock("axios", () => ({ default: { create: vi.fn(() => mocks.client) } }));
vi.mock("../makeRequest", () => ({ makeRequest: mocks.client }));
vi.mock("../lib/sessionExpiry", () => ({ attachSessionExpiry: vi.fn() }));
vi.mock("../lib/apiError", () => ({ attachApiErrorNormalizer: vi.fn() }));

import {
  createCategory,
  createProduct,
  createSubCategory,
  deleteCategory,
  deleteProduct,
  deleteSubCategory,
  fetchProduct,
  fetchProductsSharedByMe,
  fetchSharedProducts,
  setProductPinned,
  shareProduct,
  updateCategory,
  updateProduct,
  fetchMyCategories,
  fetchMyProducts,
  fetchMySubCategories,
  unshareProduct,
} from "./storeApi";

beforeEach(() => vi.clearAllMocks());

describe("storeApi catalog contracts", () => {
  it("preserves create idempotency and parses the returned decimal fields", async () => {
    mocks.post.mockResolvedValue({ data: { data: { id: 4, price: "12.50" } } });
    await expect(
      createProduct({ title: "Shirt", price: 12.5 }, "attempt-1"),
    ).resolves.toMatchObject({ price: 12.5 });
    expect(mocks.post).toHaveBeenCalledWith(
      "/products",
      {
        data: { title: "Shirt", price: 12.5 },
        idempotencyKey: "attempt-1",
      },
      { withCredentials: true },
    );
  });

  it("keeps image-only metadata with live price updates", async () => {
    mocks.put.mockResolvedValue({
      data: { data: { id: 4, price: "15", img: null } },
    });
    await expect(
      updateProduct(4, { price: 15, img: null }),
    ).resolves.toMatchObject({ price: 15, img: null });
    expect(mocks.put).toHaveBeenCalledWith(
      "/products/4",
      { data: { price: 15, img: null } },
      { withCredentials: true },
    );
  });

  it("normalizes merchant product decimal strings", async () => {
    mocks.get.mockResolvedValue({
      data: {
        products: [{ id: 1, title: "Product", price: "10.00", quantity: "3" }],
      },
    });

    await expect(fetchMyProducts()).resolves.toEqual([
      expect.objectContaining({ price: 10, quantity: 3 }),
    ]);
  });

  it("unshares one recipient through the authenticated product-share endpoint", async () => {
    await unshareProduct(42, "user/with-space ");
    expect(mocks.delete).toHaveBeenCalledWith(
      "/products/42/share/user%2Fwith-space%20",
      { withCredentials: true },
    );
  });

  it("validates category and subcategory lists", async () => {
    mocks.get
      .mockResolvedValueOnce({ data: { data: [{ id: 2, title: "Fashion" }] } })
      .mockResolvedValueOnce({ data: { data: [{ id: 3, title: "Shoes" }] } });

    await expect(fetchMyCategories()).resolves.toEqual([
      expect.objectContaining({ title: "Fashion" }),
    ]);
    await expect(fetchMySubCategories()).resolves.toEqual([
      expect.objectContaining({ title: "Shoes" }),
    ]);
    // The merchant's own lists, signed in, not the public buyer lists.
    expect(mocks.get).toHaveBeenCalledWith("/categories/mine", {
      withCredentials: true,
      params: { sort: "title:asc", pageSize: 100 },
    });
    expect(mocks.get).toHaveBeenCalledWith("/sub-categories/mine", {
      withCredentials: true,
      params: { sort: "title:asc", pageSize: 100 },
    });
  });

  it("rejects malformed merchant product records", async () => {
    mocks.get.mockResolvedValue({ data: { data: [{ title: "No id" }] } });
    await expect(fetchMyProducts()).rejects.toThrow();
  });

  it("passes paging and search to the team-shared product lists", async () => {
    mocks.get.mockResolvedValue({
      data: { data: [{ id: 5, title: "Lipstick", price: "8" }] },
    });

    await expect(
      fetchSharedProducts({ pageSize: 20, search: "lip" }),
    ).resolves.toEqual([expect.objectContaining({ id: 5, price: 8 })]);
    expect(mocks.get).toHaveBeenLastCalledWith("/products/shared", {
      withCredentials: true,
      params: { pageSize: 20, search: "lip" },
    });

    await fetchProductsSharedByMe();
    expect(mocks.get).toHaveBeenLastCalledWith("/products/shared-by-me", {
      withCredentials: true,
    });
  });
});

describe("storeApi catalog sharing and writes", () => {
  it("shares a product with one team member and returns the share", async () => {
    const share = { id: "s1", productId: 42, userId: "u1", username: "agent" };
    mocks.post.mockResolvedValue({ data: { data: share } });

    await expect(shareProduct(42, "u1")).resolves.toEqual(share);
    expect(mocks.post).toHaveBeenCalledWith(
      "/products/42/share",
      { userId: "u1" },
      { withCredentials: true },
    );
  });

  it("fetches one public product with the caller's request options", async () => {
    mocks.get.mockResolvedValue({
      data: { data: { id: 9, title: "Tee", price: "20.00" } },
    });
    const controller = new AbortController();

    await expect(
      fetchProduct(9, { signal: controller.signal }),
    ).resolves.toMatchObject({
      id: 9,
      price: 20,
    });
    expect(mocks.get).toHaveBeenCalledWith("/products/9", {
      signal: controller.signal,
    });
  });

  it("pins a product to the storefront", async () => {
    mocks.put.mockResolvedValue({
      data: { data: { id: 4, title: "Tee", isPinned: true } },
    });

    await expect(
      setProductPinned(4, { isPinned: true }),
    ).resolves.toMatchObject({ id: 4 });
    expect(mocks.put).toHaveBeenCalledWith(
      "/products/4/pin",
      { data: { isPinned: true } },
      { withCredentials: true },
    );
  });

  it("creates categories and sub-categories with an idempotency key", async () => {
    mocks.post
      .mockResolvedValueOnce({ data: { data: { id: 2, title: "Fashion" } } })
      .mockResolvedValueOnce({ data: { data: { id: 3, title: "Shoes" } } });

    await expect(
      createCategory({ title: "Fashion" }, "cat-1"),
    ).resolves.toMatchObject({
      title: "Fashion",
    });
    expect(mocks.post).toHaveBeenNthCalledWith(
      1,
      "/categories",
      { data: { title: "Fashion" }, idempotencyKey: "cat-1" },
      { withCredentials: true },
    );

    await expect(
      createSubCategory({ title: "Shoes" }, "sub-1"),
    ).resolves.toMatchObject({
      title: "Shoes",
    });
    expect(mocks.post).toHaveBeenNthCalledWith(
      2,
      "/sub-categories",
      { data: { title: "Shoes" }, idempotencyKey: "sub-1" },
      { withCredentials: true },
    );
  });

  it("renames a category", async () => {
    mocks.put.mockResolvedValue({
      data: { data: { id: 2, title: "Apparel" } },
    });

    await expect(
      updateCategory(2, { title: "Apparel" }),
    ).resolves.toMatchObject({
      title: "Apparel",
    });
    expect(mocks.put).toHaveBeenCalledWith(
      "/categories/2",
      { data: { title: "Apparel" } },
      { withCredentials: true },
    );
  });

  it("deletes products, categories and sub-categories as the signed-in merchant", async () => {
    await deleteProduct(4);
    await deleteCategory(2);
    await deleteSubCategory(3);
    expect(mocks.delete.mock.calls).toEqual([
      ["/products/4", { withCredentials: true }],
      ["/categories/2", { withCredentials: true }],
      ["/sub-categories/3", { withCredentials: true }],
    ]);
  });

  it("rejects a malformed product returned after a write", async () => {
    mocks.put.mockResolvedValue({ data: { data: { title: "No id" } } });
    await expect(setProductPinned(4, { isPinned: false })).rejects.toThrow();
  });
});
