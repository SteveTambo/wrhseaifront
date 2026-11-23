import { renderWithQueryClient } from "../../test/renderWithQueryClient";
import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import StoreTestProviders from "../../test/StoreTestProviders";

const mocks = vi.hoisted(() => ({
  fetchArchivedProducts: vi.fn(),
  restoreProduct: vi.fn(),
}));

vi.mock("../../api/storeApi", () => ({
  fetchArchivedProducts: mocks.fetchArchivedProducts,
  restoreProduct: mocks.restoreProduct,
}));

import ArchivedProducts from "./ArchivedProducts";

const render = (ui: React.ReactElement) =>
  renderWithQueryClient(<StoreTestProviders>{ui}</StoreTestProviders>);

const archived = {
  id: 7,
  title: "Warehouse Session — Early Bird",
  price: "25",
  archivedAt: "2026-10-14T10:00:00.000Z",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchArchivedProducts.mockResolvedValue([archived]);
  mocks.restoreProduct.mockResolvedValue(undefined);
});

describe("ArchivedProducts", () => {
  it("lists archived products with a Restore button", async () => {
    render(<ArchivedProducts />);
    expect(
      await screen.findByText("Warehouse Session — Early Bird"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Restore" })).toBeInTheDocument();
  });

  it("restores one product and refreshes the list", async () => {
    const user = userEvent.setup();
    render(<ArchivedProducts />);
    await user.click(await screen.findByRole("button", { name: "Restore" }));

    await waitFor(() => expect(mocks.restoreProduct).toHaveBeenCalledWith(7));
    expect(mocks.restoreProduct).toHaveBeenCalledTimes(1);
    // The refreshed list is what drops the row.
    await waitFor(() =>
      expect(mocks.fetchArchivedProducts.mock.calls.length).toBeGreaterThan(1),
    );
  });

  it("says so when nothing is archived", async () => {
    mocks.fetchArchivedProducts.mockResolvedValue([]);
    render(<ArchivedProducts />);
    expect(
      await screen.findByText("No archived products."),
    ).toBeInTheDocument();
  });

  it("shows the reason and keeps the row when a restore fails", async () => {
    mocks.restoreProduct.mockRejectedValue({
      response: { data: { message: "Could not restore." } },
    });
    const user = userEvent.setup();
    render(<ArchivedProducts />);
    await user.click(await screen.findByRole("button", { name: "Restore" }));

    expect(await screen.findByText("Could not restore.")).toBeInTheDocument();
    expect(
      screen.getByText("Warehouse Session — Early Bird"),
    ).toBeInTheDocument();
  });
});
