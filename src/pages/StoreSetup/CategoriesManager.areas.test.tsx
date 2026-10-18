import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CategoriesManager from "./CategoriesManager";

// Throws when a lookup misses so the failure names the element.
function requiredElement<T extends Element>(el: T | null, what: string): T {
  if (!el) throw new Error(`Expected ${what} to exist`);
  return el;
}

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
  default: ({
    value,
    onChange,
  }: {
    value: string;
    onChange: (value: string) => void;
  }) => (
    <input
      aria-label="Category image URL"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    />
  ),
}));

const EVENTS = { id: 1, slug: "events", name: "Events" };
const FASHION = { id: 2, slug: "fashion", name: "Fashion" };

const categoriesPanel = () =>
  requiredElement(
    screen
      .getByRole("heading", { name: "Categories" })
      .closest<HTMLElement>(".storeSetupPanel"),
    "the categories panel",
  );
const group = (name: string) =>
  requiredElement(
    screen
      .getByRole("heading", { name })
      .closest<HTMLElement>(".storeSetupAreaGroup"),
    `the ${name} group`,
  );
const rowFor = (title: string) =>
  requiredElement(
    screen.getByText(title).closest<HTMLElement>("li"),
    `the ${title} row`,
  );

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
    let resolveMove!: () => void;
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

  it("supports legacy single-area profiles with string area identifiers", async () => {
    const user = userEvent.setup();
    mocks.fetchMyStoreProfile.mockResolvedValue({
      area: { id: "legacy-events", slug: "events", name: "Events" },
    });
    mocks.fetchMyCategories.mockResolvedValue([
      { id: 10, title: "Tickets", areaId: "legacy-events" },
    ]);
    render(<CategoriesManager />);

    await screen.findByText("Tickets");
    const panel = categoriesPanel();
    await user.type(
      within(panel).getByLabelText(/new category title/i),
      "Passes",
    );
    await user.click(within(panel).getByRole("button", { name: "Add" }));

    await waitFor(() => expect(mocks.createCategory).toHaveBeenCalled());
    expect(mocks.createCategory.mock.calls[0][0]).toEqual({
      title: "Passes",
      areaId: "legacy-events",
    });
  });
});

describe("CategoriesManager — refined editor", () => {
  it("shows counts without changing area heading names", async () => {
    render(<CategoriesManager />);
    await waitFor(() => group("Events"));
    expect(
      within(categoriesPanel()).getByText("3 categories"),
    ).toBeInTheDocument();
    expect(
      within(group("Events")).getByRole("heading", { name: "Events" }),
    ).toBeInTheDocument();
    expect(within(group("Events")).getByText("1")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
  });

  it("offers an empty state and blocks blank category creation", async () => {
    mocks.fetchMyCategories.mockResolvedValue([]);
    render(<CategoriesManager />);
    await screen.findAllByText("No categories yet");
    expect(
      within(categoriesPanel()).getByRole("button", { name: "Add" }),
    ).toBeDisabled();
    expect(mocks.createCategory).not.toHaveBeenCalled();
  });

  it("retains the creation draft and idempotency key after a failed request", async () => {
    const user = userEvent.setup();
    mocks.createCategory.mockRejectedValueOnce(new Error("offline"));
    render(<CategoriesManager />);
    await waitFor(() => group("Events"));
    const panel = within(categoriesPanel());
    await user.type(panel.getByLabelText(/new category title/i), "Caps");
    await user.type(
      panel.getByLabelText(/Image URL/),
      "https://example.com/caps.png",
    );
    await user.click(panel.getByRole("button", { name: "Add" }));
    await screen.findByText("Could not add that category.");
    expect(panel.getByLabelText(/new category title/i)).toHaveValue("Caps");
    await user.click(panel.getByRole("button", { name: "Add" }));
    await waitFor(() => expect(mocks.createCategory).toHaveBeenCalledTimes(2));
    expect(mocks.createCategory.mock.calls[1]).toEqual(
      mocks.createCategory.mock.calls[0],
    );
    await waitFor(() =>
      expect(panel.getByLabelText(/new category title/i)).toHaveValue(""),
    );
  });

  it("saves category images from the inline editor", async () => {
    const user = userEvent.setup();
    render(<CategoriesManager />);
    await waitFor(() => group("Events"));
    const row = rowFor("Tickets");
    await user.click(within(row).getByRole("button", { name: "Edit image" }));
    await user.type(
      within(row).getByLabelText("Category image URL"),
      "https://example.com/tickets.png",
    );
    await user.click(within(row).getByRole("button", { name: "Save image" }));
    await waitFor(() =>
      expect(mocks.updateCategory).toHaveBeenCalledWith(10, {
        img: "https://example.com/tickets.png",
      }),
    );
    await waitFor(() =>
      expect(
        within(row).queryByLabelText("Category image URL"),
      ).not.toBeInTheDocument(),
    );
  });

  it("requires confirmation before deleting and updates the count", async () => {
    const user = userEvent.setup();
    mocks.deleteCategory.mockResolvedValue({});
    render(<CategoriesManager />);
    await waitFor(() => group("Events"));
    await user.click(
      within(rowFor("Tickets")).getByRole("button", {
        name: "Delete",
      }),
    );
    const dialog = screen.getByRole("dialog", {
      name: "Delete this category?",
    });
    expect(mocks.deleteCategory).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(mocks.deleteCategory).toHaveBeenCalledWith(10));
    await waitFor(() =>
      expect(
        within(categoriesPanel()).getByText("2 categories"),
      ).toBeInTheDocument(),
    );
  });

  it("offers a jump link to the add form, which the form's id matches", async () => {
    render(<CategoriesManager />);
    await waitFor(() => group("Events"));

    const jump = within(categoriesPanel()).getByRole("link", {
      name: "Add category",
    });
    expect(jump).toHaveAttribute("href", "#add-category");
    expect(categoriesPanel().querySelector("#add-category")).not.toBeNull();
    // Sub-categories have their own, so the two never share an id.
    expect(document.querySelectorAll("#add-category")).toHaveLength(1);
  });

  it("marks each row's Delete so the phone layout can place it", async () => {
    render(<CategoriesManager />);
    await waitFor(() => group("Events"));

    for (const button of within(categoriesPanel()).getAllByRole("button", {
      name: "Delete",
    })) {
      expect(button).toHaveClass("storeSetupDeleteBtn");
    }
  });
});
