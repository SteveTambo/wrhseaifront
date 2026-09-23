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
  createProduct,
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

    await expect(fetchMyCategories("shop")).resolves.toEqual([
      expect.objectContaining({ title: "Fashion" }),
    ]);
    await expect(fetchMySubCategories("shop")).resolves.toEqual([
      expect.objectContaining({ title: "Shoes" }),
    ]);
  });

  it("rejects malformed merchant product records", async () => {
    mocks.get.mockResolvedValue({ data: { data: [{ title: "No id" }] } });
    await expect(fetchMyProducts()).rejects.toThrow();
  });
});
