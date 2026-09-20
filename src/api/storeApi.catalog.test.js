import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  delete: vi.fn(),
  patch: vi.fn(),
}));

const client = {
  get: mocks.get,
  post: mocks.post,
  put: mocks.put,
  delete: mocks.delete,
  patch: mocks.patch,
  interceptors: { response: { use: vi.fn() } },
};

vi.mock("axios", () => ({ default: { create: vi.fn(() => client) } }));
vi.mock("../makeRequest", () => ({ makeRequest: client }));
vi.mock("../lib/sessionExpiry", () => ({ attachSessionExpiry: vi.fn() }));
vi.mock("../lib/apiError", () => ({ attachApiErrorNormalizer: vi.fn() }));

import {
  fetchMyCategories,
  fetchMyProducts,
  fetchMySubCategories,
} from "./storeApi";

beforeEach(() => vi.clearAllMocks());

describe("storeApi catalog contracts", () => {
  it("normalizes merchant product decimal strings", async () => {
    mocks.get.mockResolvedValue({
      data: { products: [{ id: 1, title: "Product", price: "10.00", quantity: "3" }] },
    });

    await expect(fetchMyProducts()).resolves.toEqual([
      expect.objectContaining({ price: 10, quantity: 3 }),
    ]);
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
