// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CategoriesManager from "./CategoriesManager.jsx";

// Each category is filed under one of its store's areas (wrhseapi's
// lib/categoryArea.js). These pin what the merchant sees and what reaches
// the API: the area a new category is filed under, and a move.

const mocks = vi.hoisted(() => ({
  fetchMyCategories: vi.fn(),
  createCategory: vi.fn(),
  updateCategory: vi.fn(),
  deleteCategory: vi.fn(),
  fetchMySubCategories: vi.fn(),
  createSubCategory: vi.fn(),
  deleteSubCategory: vi.fn(),
  fetchMyStoreProfile: vi.fn(),
}));

vi.mock("../../api/storeApi", () => ({
  fetchMyCategories: mocks.fetchMyCategories,
  createCategory: mocks.createCategory,
  updateCategory: mocks.updateCategory,
  deleteCategory: mocks.deleteCategory,
  fetchMySubCategories: mocks.fetchMySubCategories,
  createSubCategory: mocks.createSubCategory,
  deleteSubCategory: mocks.deleteSubCategory,
}));
vi.mock("../../api/storeProfileApi", () => ({
  fetchMyStoreProfile: mocks.fetchMyStoreProfile,
}));
vi.mock("./StoreSessionContext", () => ({
  useStoreSession: () => ({ tenantSlug: "shop-a" }),
}));
vi.mock("../../components/ImageField/ImageField", () => ({
  default: () => null,
}));

const EVENTS = { id: 1, slug: "events", name: "Events" };
const FASHION = { id: 2, slug: "fashion", name: "Fashion" };

const categoriesPanel = () =>
  screen
    .getByRole("heading", { name: "Categories" })
    .closest(".storeSetupPanel");
const group = (name) =>
  screen.getByRole("heading", { name }).closest(".storeSetupAreaGroup");

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchMySubCategories.mockResolvedValue([]);
  mocks.fetchMyStoreProfile.mockResolvedValue({ areas: [EVENTS, FASHION] });
  mocks.fetchMyCategories.mockResolvedValue([
    { id: 10, title: "Tickets", areaId: 1 },
    { id: 11, title: "Hoodies", areaId: 2 },
    { id: 12, title: "Stickers", areaId: null },
  ]);
  mocks.createCategory.mockResolvedValue({});
  mocks.updateCategory.mockImplementation(async (id, fields) => ({
    id,
    ...fields,
  }));
});

describe("CategoriesManager — areas", () => {
  it("groups a multi-area store's categories under each area", async () => {
    render(<CategoriesManager />);

    expect(
      await within(await waitFor(() => group("Events"))).findByText("Tickets"),
    ).toBeInTheDocument();
    expect(within(group("Fashion")).getByText("Hoodies")).toBeInTheDocument();
    expect(
      within(group("Fashion")).queryByText("Tickets"),
    ).not.toBeInTheDocument();
    // Filed under nothing: its own group, asking to be moved.
    expect(
      within(group("Not in any of your areas")).getByText("Stickers"),
    ).toBeInTheDocument();
  });

  it("files a new category under the area picked", async () => {
    const user = userEvent.setup();
    render(<CategoriesManager />);
    await waitFor(() => group("Events"));

    const panel = categoriesPanel();
    await user.type(
      within(panel).getByLabelText(/new category title/i),
      "Caps",
    );
    await user.selectOptions(
      within(panel).getByLabelText("Area"),
      String(FASHION.id),
    );
    await user.click(within(panel).getByRole("button", { name: "Add" }));

    await waitFor(() => expect(mocks.createCategory).toHaveBeenCalled());
    expect(mocks.createCategory.mock.calls[0][0]).toEqual({
      title: "Caps",
      areaId: FASHION.id,
    });
  });

  it("moves a category to another of the store's areas", async () => {
    const user = userEvent.setup();
    render(<CategoriesManager />);
    await waitFor(() => group("Events"));

    await user.selectOptions(
      screen.getByLabelText('Area for "Hoodies"'),
      String(EVENTS.id),
    );

    expect(mocks.updateCategory).toHaveBeenCalledWith(11, {
      areaId: EVENTS.id,
    });
    await waitFor(() =>
      expect(within(group("Events")).getByText("Hoodies")).toBeInTheDocument(),
    );
  });

  it("shows progress while moving a category between areas", async () => {
    const user = userEvent.setup();
    let resolveMove;
    mocks.updateCategory.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveMove = () => resolve({ id: 11, areaId: EVENTS.id });
        }),
    );
    render(<CategoriesManager />);
    await waitFor(() => group("Events"));

    await user.selectOptions(
      screen.getByLabelText('Area for "Hoodies"'),
      String(EVENTS.id),
    );

    expect(screen.getByRole("status")).toHaveTextContent("Saving area...");
    expect(screen.getByLabelText('Area for "Hoodies"')).toBeDisabled();

    resolveMove();
    await waitFor(() =>
      expect(within(group("Events")).getByText("Hoodies")).toBeInTheDocument(),
    );
  });

  it("keeps a one-area store's plain list, and files new categories there without asking", async () => {
    const user = userEvent.setup();
    mocks.fetchMyStoreProfile.mockResolvedValue({ areas: [EVENTS] });
    mocks.fetchMyCategories.mockResolvedValue([
      { id: 10, title: "Tickets", areaId: 1 },
    ]);
    render(<CategoriesManager />);

    await screen.findByText("Tickets");
    expect(
      screen.queryByRole("heading", { name: "Events" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Area")).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText('Area for "Tickets"'),
    ).not.toBeInTheDocument();

    const panel = categoriesPanel();
    await user.type(
      within(panel).getByLabelText(/new category title/i),
      "Passes",
    );
    await user.click(within(panel).getByRole("button", { name: "Add" }));

    await waitFor(() => expect(mocks.createCategory).toHaveBeenCalled());
    expect(mocks.createCategory.mock.calls[0][0]).toEqual({
      title: "Passes",
      areaId: EVENTS.id,
    });
  });
});
