import { renderWithQueryClient as render } from "../../test/renderWithQueryClient";
import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

// Delete used to go through window.confirm(), which jsdom stubs and a
// headless browser can't style — so the guard was untestable and, in the
// Android WebView, showed up as a bare "localhost says…" OS alert.
//
// These assertions are about the guard rather than the dialog's looks: the
// thing that must not regress is that a single click never reaches
// deleteProduct(). A snapshot of the dialog markup would pass just as well
// against a build that deleted first and asked afterwards.

const mocks = vi.hoisted(() => ({
  fetchMyProducts: vi.fn(),
  fetchSharedProducts: vi.fn(),
  fetchProductsSharedByMe: vi.fn(),
  deleteProduct: vi.fn(),
  shareProduct: vi.fn(),
  fetchTeamMembers: vi.fn(),
}));

vi.mock("../../api/storeApi", () => ({
  fetchMyProducts: mocks.fetchMyProducts,
  fetchSharedProducts: mocks.fetchSharedProducts,
  fetchProductsSharedByMe: mocks.fetchProductsSharedByMe,
  deleteProduct: mocks.deleteProduct,
  shareProduct: mocks.shareProduct,
}));

vi.mock("../../api/accountApi", () => ({
  fetchTeamMembers: mocks.fetchTeamMembers,
}));

vi.mock("./StoreSessionContext", () => ({
  useStoreSession: () => ({ tenantSlug: "ivana-dev", tenantApiKey: "k" }),
}));

// A plain import (the vi.mock calls above are hoisted over it), not an
// import() in beforeEach: loaded inside the hook, the component's module
// graph counted against the 10s hook timeout, which a cold load on a busy
// machine could exceed. Loaded here, it happens during collection, which
// has no timeout.
import ProductsList from "./ProductsList";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchMyProducts.mockResolvedValue([
    {
      id: 7,
      title: "Warehouse Session — Early Bird",
      price: "25",
      quantity: 100,
      type: null,
    },
  ]);
  mocks.fetchSharedProducts.mockResolvedValue([]);
  mocks.fetchProductsSharedByMe.mockResolvedValue([]);
  mocks.fetchTeamMembers.mockResolvedValue([]);
  mocks.deleteProduct.mockResolvedValue({});
});

const renderList = async () => {
  render(
    <MemoryRouter>
      <ProductsList />
    </MemoryRouter>,
  );
  await screen.findByText(
    "Warehouse Session — Early Bird",
    {},
    {
      timeout: 10_000,
    },
  );
};

describe("ProductsList — archive confirmation", () => {
  it("asks before deleting instead of calling the API on the first click", async () => {
    const user = userEvent.setup();
    await renderList();

    await user.click(screen.getByRole("button", { name: "Archive" }));

    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText("Archive this product?"),
    ).toBeInTheDocument();
    // Names the row, so the merchant can tell which listing they hit —
    // scoped to the dialog, since the table behind it shows the title too.
    expect(
      within(dialog).getByText(/Warehouse Session — Early Bird/),
    ).toBeInTheDocument();
    expect(mocks.deleteProduct).not.toHaveBeenCalled();
  });

  it("deletes nothing when the merchant cancels", async () => {
    const user = userEvent.setup();
    await renderList();

    await user.click(screen.getByRole("button", { name: "Archive" }));
    await user.click(await screen.findByRole("button", { name: "Cancel" }));

    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    expect(mocks.deleteProduct).not.toHaveBeenCalled();
    // The row survives a cancel.
    expect(
      screen.getByText("Warehouse Session — Early Bird"),
    ).toBeInTheDocument();
  });

  it("deletes the row once confirmed, and drops it from the table", async () => {
    const user = userEvent.setup();
    await renderList();

    await user.click(screen.getByRole("button", { name: "Archive" }));
    await user.click(
      await screen.findByRole("button", { name: "Archive product" }),
    );

    await waitFor(() => expect(mocks.deleteProduct).toHaveBeenCalledWith(7));
    expect(mocks.deleteProduct).toHaveBeenCalledTimes(1);
    await waitFor(() =>
      expect(
        screen.queryByText("Warehouse Session — Early Bird"),
      ).not.toBeInTheDocument(),
    );
  });

  it("closes and surfaces the reason when the delete fails", async () => {
    mocks.deleteProduct.mockRejectedValue({
      response: { data: { message: "Product has open orders." } },
    });
    const user = userEvent.setup();
    await renderList();

    await user.click(screen.getByRole("button", { name: "Archive" }));
    await user.click(
      await screen.findByRole("button", { name: "Archive product" }),
    );

    // The page-level Alert is what carries the message, so the dialog has
    // to get out of the way rather than sit on top of it.
    expect(
      await screen.findByText("Product has open orders."),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    // Nothing was removed optimistically.
    expect(
      screen.getByText("Warehouse Session — Early Bird"),
    ).toBeInTheDocument();
  });

  it("does not offer Archive for an event that has not ended yet", async () => {
    mocks.fetchMyProducts.mockResolvedValue([
      {
        id: 8,
        title: "Warehouse Session — Early Bird",
        price: "25",
        quantity: 100,
        eventStage: "advance",
        eventDate: new Date(Date.now() + 3 * 86400000).toISOString(),
      },
    ]);
    await renderList();

    const archive = screen.getByRole("button", { name: "Archive" });
    expect(archive).toBeDisabled();
    expect(archive).toHaveAttribute(
      "title",
      "An event can only be archived after it has ended.",
    );
  });
});
