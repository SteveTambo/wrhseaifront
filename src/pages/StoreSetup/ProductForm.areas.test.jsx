import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";

// The product form's category picker, for a store in several areas: its
// categories under a heading per area (see lib/groupByArea.js), and still
// the same category ids reaching the API.

const mocks = vi.hoisted(() => ({
  fetchMyStoreProfile: vi.fn(),
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  fetchProduct: vi.fn(),
  fetchMyCategories: vi.fn(),
  fetchMySubCategories: vi.fn(),
}));

vi.mock("../../api/storeProfileApi", () => ({
  fetchMyStoreProfile: mocks.fetchMyStoreProfile,
}));

vi.mock("../../api/storeApi", () => ({
  createProduct: mocks.createProduct,
  updateProduct: mocks.updateProduct,
  fetchProduct: mocks.fetchProduct,
  fetchMyCategories: mocks.fetchMyCategories,
  fetchMySubCategories: mocks.fetchMySubCategories,
}));

vi.mock("./StoreSessionContext", () => ({
  useStoreSession: () => ({ tenantSlug: "shop-a", tenantApiKey: "k" }),
}));

vi.mock("../../components/ImageField/ImageField", () => ({
  default: () => <div data-testid="image-field" />,
}));

const EVENTS = { id: 1, slug: "events", name: "Events" };
const FASHION = { id: 2, slug: "fashion", name: "Fashion" };

let ProductForm;

beforeEach(async () => {
  vi.clearAllMocks();
  mocks.fetchMyStoreProfile.mockResolvedValue({ tenantSlug: "shop-a", areas: [EVENTS, FASHION] });
  mocks.fetchMyCategories.mockResolvedValue([
    { id: 10, title: "Tickets", areaId: EVENTS.id },
    { id: 11, title: "Hoodies", areaId: FASHION.id },
  ]);
  mocks.fetchMySubCategories.mockResolvedValue([]);
  mocks.createProduct.mockResolvedValue({ id: 1 });
  ({ default: ProductForm } = await import("./ProductForm"));
});

afterEach(() => {
  vi.resetModules();
});

const renderForm = () =>
  render(
    <MemoryRouter initialEntries={["/account/store/products/new"]}>
      <Routes>
        <Route path="/account/store/products/new" element={<ProductForm />} />
        <Route path="/account/store/products" element={<div>list</div>} />
      </Routes>
    </MemoryRouter>,
  );

const areaGroup = (name) => screen.getByRole("heading", { name }).closest(".checkboxListGroup");

describe("ProductForm — categories by area", () => {
  it("lists a multi-area store's categories under each area", async () => {
    renderForm();

    await waitFor(() => expect(screen.getByRole("heading", { name: "Fashion" })).toBeInTheDocument());
    expect(within(areaGroup("Fashion")).getByLabelText("Hoodies")).toBeInTheDocument();
    expect(within(areaGroup("Events")).getByLabelText("Tickets")).toBeInTheDocument();
    expect(within(areaGroup("Events")).queryByLabelText("Hoodies")).not.toBeInTheDocument();
  });

  it("still sends the ticked category's id", async () => {
    const user = userEvent.setup();
    renderForm();

    await waitFor(() => expect(screen.getByRole("heading", { name: "Fashion" })).toBeInTheDocument());
    await user.type(screen.getByLabelText(/title/i), "Club hoodie");
    await user.type(screen.getByLabelText(/price/i), "20");
    await user.click(within(areaGroup("Fashion")).getByLabelText("Hoodies"));
    await user.click(screen.getByRole("button", { name: /add product/i }));

    await waitFor(() => expect(mocks.createProduct).toHaveBeenCalled());
    expect(mocks.createProduct.mock.calls[0][0].categories).toEqual([11]);
  });

  it("keeps a one-area store's plain list", async () => {
    mocks.fetchMyStoreProfile.mockResolvedValue({ tenantSlug: "shop-a", areas: [FASHION] });
    mocks.fetchMyCategories.mockResolvedValue([{ id: 11, title: "Hoodies", areaId: FASHION.id }]);
    renderForm();

    await screen.findByLabelText("Hoodies");
    expect(screen.queryByRole("heading", { name: "Fashion" })).not.toBeInTheDocument();
  });
});
