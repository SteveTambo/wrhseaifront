import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import CategoryPicker from "./CategoryPicker";

// The product form's category picker, for a store in several areas: a
// toggle per area showing that area's categories (CategoryPicker.jsx),
// with ticks surviving a switch and the same ids reaching the API.

const mocks = vi.hoisted(() => ({
  fetchMyStoreProfile: vi.fn(),
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  fetchMyProducts: vi.fn(),
  fetchMyCategories: vi.fn(),
  fetchMySubCategories: vi.fn(),
}));

vi.mock("../../api/storeProfileApi", () => ({
  fetchMyStoreProfile: mocks.fetchMyStoreProfile,
}));

vi.mock("../../api/storeApi", () => ({
  createProduct: mocks.createProduct,
  updateProduct: mocks.updateProduct,
  fetchMyProducts: mocks.fetchMyProducts,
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
const MERCH = { id: 3, slug: "merchandise", name: "Merchandise" };
const CINEMA = { id: 4, slug: "cinema", name: "Cinema" };

const TICKETS = { id: 10, title: "Tickets", areaId: EVENTS.id };
const HOODIES = { id: 11, title: "Hoodies", areaId: FASHION.id };

let ProductForm: React.ComponentType;

beforeEach(async () => {
  vi.clearAllMocks();
  // Merchandise has no categories, so it gets no toggle.
  mocks.fetchMyStoreProfile.mockResolvedValue({
    tenantSlug: "shop-a",
    areas: [EVENTS, FASHION, MERCH],
  });
  mocks.fetchMyCategories.mockResolvedValue([TICKETS, HOODIES]);
  mocks.fetchMySubCategories.mockResolvedValue([]);
  mocks.fetchMyProducts.mockResolvedValue([]);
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

const toggle = (name: string) =>
  screen.getByRole("button", { name: new RegExp(`^${name}`) });

describe("ProductForm — area toggle", () => {
  it("keeps event areas enabled and ordinary areas disabled when editing a ticket", async () => {
    mocks.fetchMyProducts.mockResolvedValue([
      {
        id: 77,
        tenantSlug: "shop-a",
        title: "Club night",
        price: 20,
        quantity: 10,
        areaId: EVENTS.id,
        eventStage: "upcoming",
        categories: [],
        subCategories: [],
      },
    ]);
    render(
      <MemoryRouter initialEntries={["/account/store/products/77"]}>
        <Routes>
          <Route path="/account/store/products/:id" element={<ProductForm />} />
        </Routes>
      </MemoryRouter>,
    );

    const area = await screen.findByLabelText(/store area/i);
    expect(area).toHaveValue(String(EVENTS.id));
    expect(screen.getByRole("option", { name: "Events" })).toBeEnabled();
    expect(screen.getByRole("option", { name: "Fashion" })).toBeDisabled();
    expect(screen.getByRole("option", { name: "Merchandise" })).toBeDisabled();
  });

  it("toggles between the areas that have categories, showing each one's own", async () => {
    const user = userEvent.setup();
    renderForm();

    await waitFor(() => expect(toggle("Events")).toBeInTheDocument());
    expect(
      screen.queryByRole("button", { name: /^Merchandise/ }),
    ).not.toBeInTheDocument();
    expect(toggle("Events")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("Tickets")).toBeInTheDocument();
    expect(screen.queryByLabelText("Hoodies")).not.toBeInTheDocument();

    await user.click(toggle("Fashion"));
    expect(toggle("Fashion")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("Hoodies")).toBeInTheDocument();
    expect(screen.queryByLabelText("Tickets")).not.toBeInTheDocument();
  });

  it("keeps categories ticked across a switch, and sends them all", async () => {
    const user = userEvent.setup();
    renderForm();

    await waitFor(() => expect(toggle("Events")).toBeInTheDocument());
    await user.type(screen.getByLabelText(/title/i), "Club night + hoodie");
    await user.type(screen.getByLabelText(/price/i), "20");
    await user.type(screen.getByLabelText(/quantity/i), "10");

    await user.click(toggle("Fashion"));
    await user.click(screen.getByLabelText("Hoodies"));
    await user.click(toggle("Events"));
    await user.click(screen.getByLabelText("Tickets"));
    // Out of sight but still ticked, and counted on its toggle.
    expect(toggle("Fashion")).toHaveTextContent("Fashion1");

    // Ticking an Events category makes this an event listing, which
    // requires an end date before the native form will submit.
    const eventDate = screen.getByLabelText(/event end date/i);
    await user.clear(eventDate);
    await user.type(eventDate, "2026-10-01");

    await user.click(screen.getByRole("button", { name: /add product/i }));

    await waitFor(() => expect(mocks.createProduct).toHaveBeenCalled());
    expect([...mocks.createProduct.mock.calls[0][0].categories].sort()).toEqual(
      [10, 11],
    );
  }, 15000);

  it("keeps a one-area store's plain list", async () => {
    mocks.fetchMyStoreProfile.mockResolvedValue({
      tenantSlug: "shop-a",
      areas: [FASHION],
    });
    mocks.fetchMyCategories.mockResolvedValue([HOODIES]);
    renderForm();

    await screen.findByLabelText("Hoodies");
    expect(
      screen.queryByRole("group", { name: "Area" }),
    ).not.toBeInTheDocument();
  });

  it("blocks a Cinema screening with a category selected from another area", async () => {
    mocks.fetchMyStoreProfile.mockResolvedValue({
      tenantSlug: "shop-a",
      areas: [CINEMA, FASHION],
    });
    mocks.fetchMyCategories.mockResolvedValue([
      { id: 12, title: "Screenings", areaId: CINEMA.id },
      HOODIES,
    ]);
    const user = userEvent.setup();
    renderForm();

    await waitFor(() => expect(toggle("Cinema")).toBeInTheDocument());
    await user.click(screen.getByLabelText("Screenings"));
    await user.click(toggle("Fashion"));
    await user.click(screen.getByLabelText("Hoodies"));
    await user.click(screen.getByRole("button", { name: /add product/i }));

    expect(
      await screen.findByText(
        /Cinema screenings can only use Cinema categories/i,
      ),
    ).toBeInTheDocument();
    expect(mocks.createProduct).not.toHaveBeenCalled();
  });
});

describe("CategoryPicker", () => {
  const areas = [EVENTS, FASHION];
  const categories = [TICKETS, HOODIES];

  it("opens on the area a product being edited already has a category in", () => {
    render(
      <CategoryPicker
        categories={categories}
        areas={areas}
        selectedIds={["11"]}
        onToggle={() => {}}
      />,
    );

    expect(toggle("Fashion")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText("Hoodies")).toBeChecked();
  });

  it("shows no toggle when only one area has categories", () => {
    render(
      <CategoryPicker
        categories={[HOODIES]}
        areas={areas}
        selectedIds={[]}
        onToggle={() => {}}
      />,
    );

    expect(
      screen.queryByRole("group", { name: "Area" }),
    ).not.toBeInTheDocument();
    expect(screen.getByLabelText("Hoodies")).toBeInTheDocument();
  });
});
