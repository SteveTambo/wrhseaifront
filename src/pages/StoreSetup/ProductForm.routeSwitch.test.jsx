// The editor stays mounted when :id changes; a cinema listing's screening state must not leak into the next product.
import React from "react";
import { expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useNavigate } from "react-router-dom";
import { renderWithQueryClient } from "../../test/renderWithQueryClient.jsx";
const mocks = vi.hoisted(() => ({ products: vi.fn(), store: vi.fn() }));
vi.mock("../../api/storeProfileApi", () => ({
  fetchMyStoreProfile: mocks.store,
}));
vi.mock("../../api/storeApi", () => ({
  fetchMyProducts: mocks.products,
  fetchMyCategories: async () => [],
  fetchMySubCategories: async () => [],
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
}));
vi.mock("./StoreSessionContext", () => ({
  useStoreSession: () => ({ tenantSlug: "audit" }),
}));
vi.mock("../../components/ImageField/ImageField", () => ({
  default: () => null,
}));
vi.mock("../../components/UnsavedChangesGuard/UnsavedChangesGuard", () => ({
  default: () => null,
}));
vi.mock("./CinemaCancellationPanel", () => ({
  default: () => null,
}));
/** @typedef {{ children?: import("react").ReactNode }} KidsProps */
vi.mock("@mui/material", () => ({
  Button: (
    /** @type {KidsProps & Record<string, unknown>} */ { children, ...props },
  ) => <button {...props}>{children}</button>,
  CircularProgress: () => null,
  Dialog: (/** @type {KidsProps & { open?: boolean }} */ { open, children }) =>
    open ? <div>{children}</div> : null,
  DialogTitle: (/** @type {KidsProps} */ { children }) => <div>{children}</div>,
  DialogContent: (/** @type {KidsProps} */ { children }) => (
    <div>{children}</div>
  ),
  Typography: (/** @type {KidsProps} */ { children }) => (
    <span>{children}</span>
  ),
}));
import ProductForm from "./ProductForm.jsx";
function Editor() {
  const navigate = useNavigate();
  return (
    <>
      <button onClick={() => navigate("/products/2/edit")}>Next product</button>
      <button onClick={() => navigate("/products/new")}>New product</button>
      <ProductForm />
    </>
  );
}

const seed = () => {
  mocks.store.mockResolvedValue({
    isPublic: true,
    areas: [
      { id: 1, slug: "cinema" },
      { id: 2, slug: "food" },
    ],
  });
  mocks.products.mockResolvedValue([
    {
      id: 1,
      tenantSlug: "audit",
      title: "Film",
      price: 10,
      quantity: 20,
      admissionKind: "CINEMA",
      areaId: 1,
      cinemaScreening: {
        id: "screen",
        movieTitle: "Film",
        timezone: "Africa/Nairobi",
        capacity: 20,
      },
    },
    {
      id: 2,
      tenantSlug: "audit",
      title: "Popcorn",
      price: 5,
      quantity: 10,
      areaId: 2,
    },
  ]);
};

const open = async () => {
  seed();
  renderWithQueryClient(
    <MemoryRouter initialEntries={["/products/1/edit"]}>
      <Routes>
        <Route path="/products/:id/edit" element={<Editor />} />
        <Route path="/products/new" element={<Editor />} />
      </Routes>
    </MemoryRouter>,
  );
  await waitFor(() =>
    expect(screen.getByLabelText(/^Title/)).toHaveValue("Film"),
  );
  await screen.findByLabelText(/Available places/);
};

it("drops the screening when the edit route changes to an ordinary product", async () => {
  await open();
  fireEvent.click(screen.getByText("Next product"));
  await screen.findByDisplayValue("Popcorn");
  await waitFor(() =>
    expect(screen.queryByLabelText(/Movie title/)).toBeNull(),
  );
  expect(screen.queryByLabelText(/Available places/)).toBeNull();
  expect(screen.getByLabelText(/Quantity in stock/)).toBeEnabled();
});

it("drops the screening when the route changes to a new listing", async () => {
  await open();
  fireEvent.click(screen.getByText("New product"));
  await waitFor(() => expect(screen.getByLabelText(/^Title/)).toHaveValue(""));
  expect(screen.queryByLabelText(/Movie title/)).toBeNull();
});
