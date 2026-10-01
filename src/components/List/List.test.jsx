// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React from "react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { waitFor } from "@testing-library/react";
import { renderWithQueryClient } from "../../test/renderWithQueryClient";

const mocks = vi.hoisted(() => ({ fetchProducts: vi.fn() }));

vi.mock("../../api/marketplaceApi", () => ({
  fetchProducts: (...args) => mocks.fetchProducts(...args),
}));
vi.mock("../Card/Card", () => ({ default: () => null }));

import List from "./List";

describe("List price cap", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.fetchProducts.mockResolvedValue([]);
  });

  it("sends a cap of 0, which the slider labels 'Up to $0'", async () => {
    renderWithQueryClient(<List tenantSlug="acme" maxPrice={0} sort="asc" />);

    await waitFor(() =>
      expect(mocks.fetchProducts).toHaveBeenCalledWith(
        expect.objectContaining({ tenantSlug: "acme", maxPrice: 0 }),
      ),
    );
  });

  it("sends no cap when none is set", async () => {
    renderWithQueryClient(
      <List tenantSlug="acme" maxPrice={null} sort="asc" />,
    );

    await waitFor(() => expect(mocks.fetchProducts).toHaveBeenCalled());
    expect(mocks.fetchProducts.mock.calls[0][0]).not.toHaveProperty("maxPrice");
  });
});
