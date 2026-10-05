import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { renderWithQueryClient } from "../../../test/renderWithQueryClient";
import {
  useEditableProduct,
  useProductFormReferenceData,
} from "./useProductFormData";

const api = vi.hoisted(() => ({
  fetchMyCategories: vi.fn(),
  fetchMySubCategories: vi.fn(),
  fetchMyProducts: vi.fn(),
  fetchMyStoreProfile: vi.fn(),
}));

vi.mock("../../../api/storeApi", () => ({
  fetchMyCategories: api.fetchMyCategories,
  fetchMySubCategories: api.fetchMySubCategories,
  fetchMyProducts: api.fetchMyProducts,
}));
vi.mock("../../../api/storeProfileApi", () => ({
  fetchMyStoreProfile: api.fetchMyStoreProfile,
}));

/** @type {{ current: any }} */
const latest = { current: null };

function Reference({ tenantSlug = /** @type {string | undefined} */ ("") }) {
  const query = useProductFormReferenceData(tenantSlug);
  latest.current = query;
  return <p>{query.status}</p>;
}

function Editable({
  id = /** @type {string | number | undefined} */ (undefined),
  tenantSlug = /** @type {string | undefined} */ (undefined),
}) {
  const query = useEditableProduct(id, tenantSlug);
  latest.current = query;
  return <p>{query.error ? query.error.message : query.status}</p>;
}

beforeEach(() => {
  Object.values(api).forEach((fn) => fn.mockReset());
  latest.current = null;
});

describe("useProductFormReferenceData", () => {
  it("waits for a tenant before fetching", () => {
    renderWithQueryClient(<Reference tenantSlug="" />);
    expect(latest.current.fetchStatus).toBe("idle");
    expect(api.fetchMyCategories).not.toHaveBeenCalled();
  });

  it("loads categories, subcategories and the store together", async () => {
    api.fetchMyCategories.mockResolvedValue([{ id: 1 }]);
    api.fetchMySubCategories.mockResolvedValue([{ id: 2 }]);
    api.fetchMyStoreProfile.mockResolvedValue({ name: "Shop" });

    renderWithQueryClient(<Reference tenantSlug="shop" />);
    await screen.findByText("success");

    expect(api.fetchMyCategories).toHaveBeenCalledWith("shop");
    expect(api.fetchMySubCategories).toHaveBeenCalledWith("shop");
    expect(latest.current.data).toEqual({
      categories: [{ id: 1 }],
      subCategories: [{ id: 2 }],
      store: { name: "Shop" },
    });
  });

  it("still loads when the store profile fails", async () => {
    api.fetchMyCategories.mockResolvedValue([]);
    api.fetchMySubCategories.mockResolvedValue([]);
    api.fetchMyStoreProfile.mockRejectedValue(new Error("403"));

    renderWithQueryClient(<Reference tenantSlug="shop" />);
    await screen.findByText("success");
    expect(latest.current.data.store).toBeNull();
  });
});

describe("useEditableProduct", () => {
  it("needs both an id and a tenant", () => {
    renderWithQueryClient(<Editable id="5" />);
    expect(latest.current.fetchStatus).toBe("idle");
    expect(api.fetchMyProducts).not.toHaveBeenCalled();
  });

  it("returns the matching product, comparing ids as strings", async () => {
    const product = { id: 5, tenantSlug: "shop", name: "Mug" };
    api.fetchMyProducts.mockResolvedValue([
      { id: 4, tenantSlug: "shop" },
      product,
    ]);
    renderWithQueryClient(<Editable id="5" tenantSlug="shop" />);
    await screen.findByText("success");
    expect(latest.current.data).toBe(product);
  });

  it("fails when the product is missing", async () => {
    api.fetchMyProducts.mockResolvedValue([{ id: 1, tenantSlug: "shop" }]);
    renderWithQueryClient(<Editable id="9" tenantSlug="shop" />);
    expect(await screen.findByText("Product not found.")).toBeInTheDocument();
  });

  it("refuses another store's product", async () => {
    api.fetchMyProducts.mockResolvedValue([{ id: 9, tenantSlug: "other" }]);
    renderWithQueryClient(<Editable id={9} tenantSlug="shop" />);
    await waitFor(() =>
      expect(
        screen.getByText("You can only edit your own products."),
      ).toBeInTheDocument(),
    );
  });
});
