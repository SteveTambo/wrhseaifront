// Audit evidence: asserts the observed bug, not the desired fixed behavior.
import React from "react";
import { expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useNavigate } from "react-router-dom";
import { renderWithQueryClient } from "../../src/test/renderWithQueryClient.jsx";
const mocks = vi.hoisted(() => ({ products: vi.fn(), store: vi.fn() }));
vi.mock("../../src/api/storeProfileApi", () => ({
  fetchMyStoreProfile: mocks.store,
}));
vi.mock("../../src/api/storeApi", () => ({
  fetchMyProducts: mocks.products,
  fetchMyCategories: async () => [],
  fetchMySubCategories: async () => [],
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
}));
vi.mock("../../src/pages/StoreSetup/StoreSessionContext", () => ({
  useStoreSession: () => ({ tenantSlug: "audit" }),
}));
vi.mock("../../src/components/ImageField/ImageField", () => ({
  default: () => null,
}));
vi.mock("../../src/components/UnsavedChangesGuard/UnsavedChangesGuard", () => ({
  default: () => null,
}));
vi.mock("../../src/pages/StoreSetup/CinemaCancellationPanel", () => ({
  default: () => null,
}));
vi.mock("@mui/material", () => ({
  Button: ({ children, ...props }) => <button {...props}>{children}</button>,
  CircularProgress: () => null,
  Dialog: ({ open, children }) => (open ? <div>{children}</div> : null),
  DialogTitle: ({ children }) => <div>{children}</div>,
  DialogContent: ({ children }) => <div>{children}</div>,
  Typography: ({ children }) => <span>{children}</span>,
}));
import ProductForm from "../../src/pages/StoreSetup/ProductForm.jsx";
function Editor() {
  const navigate = useNavigate();
  return (
    <>
      <button onClick={() => navigate("/products/2/edit")}>Next product</button>
      <ProductForm />
    </>
  );
}
it("retains cinema state when the edit route changes to an ordinary product", async () => {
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
  renderWithQueryClient(
    <MemoryRouter initialEntries={["/products/1/edit"]}>
      <Routes>
        <Route path="/products/:id/edit" element={<Editor />} />
      </Routes>
    </MemoryRouter>,
  );
  await waitFor(() =>
    expect(screen.getByLabelText(/^Title/)).toHaveValue("Film"),
  );
  await screen.findByLabelText(/Available places/);
  fireEvent.click(screen.getByText("Next product"));
  await screen.findByDisplayValue("Popcorn");
  await waitFor(() =>
    expect(screen.getByLabelText(/Available places/)).toBeDisabled(),
  );
  expect(screen.queryByLabelText(/Quantity in stock/)).toBeNull();
  expect(screen.getByLabelText(/Movie title/)).toHaveValue("Film");
});
