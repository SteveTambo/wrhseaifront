import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import type { UserEvent } from "@testing-library/user-event";

// These tests exist because of a bug that shipped and was found by reading
// the database, not by testing: an event listing sold normally and minted
// no tickets, because the form saved eventStage: null.
//
// The cause was a race, not a typo. `isEventsStore` starts as null and is
// filled in asynchronously from the store profile, while the submit path
// read it as a plain boolean — so `isEventsStore ? form.eventStage : null`
// treated "still loading" exactly like "not an events store". Submitting
// during that window silently produced a listing that could never admit
// anyone, and because the selector isn't rendered during that window
// either, nothing on screen looked wrong.
//
// So the assertions here are deliberately about what reaches the API, not
// about what the form looks like. A test that only checked for the
// selector would have passed against the broken build.

const mocks = vi.hoisted(() => ({
  fetchMyStoreProfile: vi.fn(),
  createProduct: vi.fn(),
  updateProduct: vi.fn(),
  fetchMyProducts: vi.fn(),
  fetchMyCategories: vi.fn(),
  fetchMySubCategories: vi.fn(),
  showToast: vi.fn(),
}));

vi.mock("../../lib/toastStore", () => ({ showToast: mocks.showToast }));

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
  useStoreSession: () => ({ tenantSlug: "ivana-dev", tenantApiKey: "k" }),
}));

// The uploader pulls in the Cloudinary widget script; irrelevant here.
vi.mock("../../components/ImageField/ImageField", () => ({
  default: () => <div data-testid="image-field" />,
}));

let ProductForm: React.ComponentType;

// Throws when the form is missing so the failure names the cause.
const queryForm = (): HTMLFormElement => {
  const form = document.querySelector<HTMLFormElement>("form");
  if (!form) throw new Error("no form on screen");
  return form;
};

beforeEach(async () => {
  vi.clearAllMocks();
  mocks.fetchMyCategories.mockResolvedValue([]);
  mocks.fetchMySubCategories.mockResolvedValue([]);
  mocks.fetchMyProducts.mockResolvedValue([]);
  mocks.createProduct.mockResolvedValue({ id: 1 });
  ({ default: ProductForm } = await import("./ProductForm"));
}, 60_000);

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

// Fills every field the browser's own required-field validation blocks
// on, so the submit actually reaches the API call. Title, price and
// quantity are all marked required in the markup — missing any leaves
// reportValidity() false and the submit returns before doing anything,
// which looks identical to the guard under test.
const fillRequired = async (user: UserEvent) => {
  const title = screen.getByLabelText(/title/i);
  await user.clear(title);
  await user.type(title, "HBX Artist Campaign");

  const price = screen.getByLabelText(/price/i);
  await user.clear(price);
  await user.type(price, "4.97");

  const quantity = screen.getByLabelText(/quantity|stock|available places/i);
  await user.clear(quantity);
  await user.type(quantity, "100");

  const eventDate = screen.queryByLabelText(/event end date/i);
  if (eventDate) {
    await user.clear(eventDate);
    await user.type(eventDate, "2026-10-01");
  }
};

// An Events-only store: every listing is a ticket, categorised or not. A
// store in Events and elsewhere is covered by the multi-area tests below.
const eventsStore = {
  tenantSlug: "ivana-dev",
  area: { slug: "events" },
  areas: [{ id: 15, slug: "events" }],
};
const fashionStore = {
  tenantSlug: "habix-test-2",
  isPublic: false,
  area: { slug: "fashion" },
  areas: [{ slug: "fashion" }],
};
const publicFashionStore = { ...fashionStore, isPublic: true };

// What a live (already published) product's edit may send.
const LIVE_EDIT_KEYS = [
  "acceptedPaymentMethods",
  "categories",
  "description",
  "discountPercent",
  "img",
  "img2",
  "locationLink",
  "musicLink",
  "price",
  "sizes",
  "subCategories",
];

describe("ProductForm — event stage", () => {
  it("reuses the creation key after a lost response and rotates it for changed input", async () => {
    mocks.fetchMyStoreProfile.mockResolvedValue({
      tenantSlug: "ivana-dev",
      isPublic: true,
      areas: [{ id: 1, slug: "fashion", name: "Fashion" }],
    });
    mocks.createProduct.mockRejectedValue(new TypeError("Failed to fetch"));
    const user = userEvent.setup();
    renderForm();
    await fillRequired(user);
    await act(async () => queryForm().requestSubmit());
    await waitFor(() => expect(mocks.createProduct).toHaveBeenCalledTimes(1));
    const originalKey = mocks.createProduct.mock.calls[0][1];
    await act(async () => queryForm().requestSubmit());
    await waitFor(() => expect(mocks.createProduct).toHaveBeenCalledTimes(2));
    expect(mocks.createProduct.mock.calls[1][1]).toBe(originalKey);
    await user.clear(screen.getByLabelText(/title/i));
    await user.type(screen.getByLabelText(/title/i), "Changed product");
    await act(async () => queryForm().requestSubmit());
    await waitFor(() => expect(mocks.createProduct).toHaveBeenCalledTimes(3));
    expect(mocks.createProduct.mock.calls[2][1]).not.toBe(originalKey);
  });
  it("toasts the missing end date instead of failing silently", async () => {
    const user = userEvent.setup();
    mocks.fetchMyStoreProfile.mockResolvedValue(eventsStore);
    renderForm();
    await screen.findByLabelText(/ticket stage/i);
    await fillRequired(user);
    await user.clear(screen.getByLabelText(/event end date/i));
    await user.click(screen.getByRole("button", { name: /add product/i }));

    expect(mocks.createProduct).not.toHaveBeenCalled();
    expect(
      await screen.findByText("Please fill in: Event end date."),
    ).toBeInTheDocument();
    expect(mocks.showToast).toHaveBeenCalledWith(
      "Please fill in: Event end date.",
      "error",
      5000,
    );
  });

  it("sends the ticket stage for a store in the events area", async () => {
    const user = userEvent.setup();
    mocks.fetchMyStoreProfile.mockResolvedValue(eventsStore);
    renderForm();

    expect(
      screen.getByText(
        /after publishing, price, discount, quantity, photos, description, categories, accepted payment methods, and ticket links for event tickets can change/i,
      ),
    ).toBeInTheDocument();
    await screen.findByLabelText(/ticket stage/i);
    await fillRequired(user);
    await user.click(screen.getByRole("button", { name: /add product/i }));

    await waitFor(() => expect(mocks.createProduct).toHaveBeenCalled());
    expect(mocks.createProduct.mock.calls[0][0]).toMatchObject({
      eventStage: "upcoming",
    });
  }, 15000);

  it("sends no stage for a store outside the events area", async () => {
    const user = userEvent.setup();
    mocks.fetchMyStoreProfile.mockResolvedValue(fashionStore);
    renderForm();

    await waitFor(() => expect(mocks.fetchMyStoreProfile).toHaveBeenCalled());
    expect(screen.queryByLabelText(/ticket stage/i)).not.toBeInTheDocument();

    await fillRequired(user);
    await user.click(screen.getByRole("button", { name: /add product/i }));

    await waitFor(() => expect(mocks.createProduct).toHaveBeenCalled());
    expect(mocks.createProduct.mock.calls[0][0].eventStage).toBeNull();
  });

  it.each(["beauty", "food"])(
    "keeps %s listings on the standard non-ticket product flow",
    async (slug) => {
      const user = userEvent.setup();
      const area = { id: 22, slug, name: slug };
      mocks.fetchMyStoreProfile.mockResolvedValue({
        tenantSlug: "wrhse-stall",
        area,
        areas: [area],
      });
      renderForm();

      await waitFor(() => expect(mocks.fetchMyStoreProfile).toHaveBeenCalled());
      expect(screen.queryByLabelText(/ticket stage/i)).not.toBeInTheDocument();

      await fillRequired(user);
      await user.click(screen.getByRole("button", { name: /add product/i }));

      await waitFor(() => expect(mocks.createProduct).toHaveBeenCalled());
      expect(mocks.createProduct.mock.calls[0][0].eventStage).toBeNull();
    },
  );

  it("locks private stores to normal listings", async () => {
    mocks.fetchMyStoreProfile.mockResolvedValue(fashionStore);
    renderForm();

    const listingType = await screen.findByLabelText(/listing type/i);
    expect(listingType).toHaveValue("normal");
    expect(listingType).toBeDisabled();
    expect(
      screen.getByText(/private stores use normal listings/i),
    ).toBeInTheDocument();
  });

  it("lets public stores choose a listing type", async () => {
    const user = userEvent.setup();
    mocks.fetchMyStoreProfile.mockResolvedValue(publicFashionStore);
    renderForm();

    const listingType = await screen.findByLabelText(/listing type/i);
    expect(listingType).toBeEnabled();
    await user.selectOptions(listingType, "featured");
    expect(listingType).toHaveValue("featured");
  });

  // THE REGRESSION. Before the fix this submitted happily and posted
  // eventStage: null for a store that sells tickets.
  it("refuses to submit while the store profile is still loading", async () => {
    const user = userEvent.setup();
    let resolveProfile!: (value: unknown) => void;
    mocks.fetchMyStoreProfile.mockReturnValue(
      new Promise((res) => {
        resolveProfile = res;
      }),
    );
    renderForm();

    await fillRequired(user);

    const form = queryForm();
    const submit = screen.getByRole("button", { name: /add product/i });

    // The substantive assertion first, and it deliberately bypasses the
    // button by submitting the form directly. Disabling the control is
    // only the visible half of the fix; if the submit handler itself
    // stopped guarding, a keyboard Enter or a programmatic submit would
    // still post eventStage: null and mint a listing that admits nobody.
    // Asserting on what reaches the API keeps that hole closed.
    await act(async () => {
      form.requestSubmit();
    });
    expect(mocks.createProduct).not.toHaveBeenCalled();

    await user.click(submit);
    expect(mocks.createProduct).not.toHaveBeenCalled();
    expect(submit).toBeDisabled();

    // Once the answer arrives the form becomes usable and carries the stage.
    await act(async () => {
      resolveProfile(eventsStore);
    });
    await screen.findByLabelText(/ticket stage/i);
    const resolvedEventDate = screen.getByLabelText(/event end date/i);
    await user.clear(resolvedEventDate);
    await user.type(resolvedEventDate, "2026-10-01");
    await waitFor(() => expect(submit).not.toBeDisabled());

    await user.click(submit);
    await waitFor(() => expect(mocks.createProduct).toHaveBeenCalled());
    expect(mocks.createProduct.mock.calls[0][0].eventStage).toBe("upcoming");
  });

  // A network blip on the profile lookup lands in the same catch as "this
  // merchant has no store profile". For an events merchant that would
  // silently produce a listing that sells and admits nobody, so the form
  // has to say so rather than quietly carrying on.
  it("warns when the store profile lookup fails", async () => {
    const user = userEvent.setup();
    mocks.fetchMyStoreProfile.mockRejectedValue(new Error("network"));
    renderForm();

    expect(
      await screen.findByText(/couldn't load your store profile/i),
    ).toBeInTheDocument();
    await fillRequired(user);
    const submit = screen.getByRole("button", { name: /add product/i });
    expect(submit).toBeDisabled();
    await user.click(submit);
    expect(mocks.createProduct).not.toHaveBeenCalled();
  });

  // Live edits allow price, discount, quantity, and photos; event metadata and the title stay locked.
  it("limits live edits to price, discount, quantity, photos, description, and categories", async () => {
    const user = userEvent.setup();
    mocks.fetchMyStoreProfile.mockRejectedValue(new Error("network"));
    mocks.fetchMyProducts.mockResolvedValue([
      {
        id: 7,
        tenantSlug: "ivana-dev",
        title: "Habix WRHSE Giveaway",
        price: "3",
        quantity: 10,
        eventStage: "early_bird",
        eventDate: "2026-10-01T00:00:00.000Z",
        img: "https://example.com/old.jpg",
        img2: "https://example.com/old-back.jpg",
        categories: [],
        subCategories: [],
      },
    ]);
    mocks.updateProduct.mockResolvedValue({ id: 7 });
    render(
      <MemoryRouter initialEntries={["/account/store/products/7/edit"]}>
        <Routes>
          <Route
            path="/account/store/products/:id/edit"
            element={<ProductForm />}
          />
          <Route path="/account/store/products" element={<div>list</div>} />
        </Routes>
      </MemoryRouter>,
    );

    const title = await screen.findByLabelText(/title/i);
    expect(title).toHaveValue("Habix WRHSE Giveaway");
    expect(title).toHaveAttribute("readonly");
    expect(
      screen.getByText(
        /price, discount, quantity, photos, description, categories, accepted payment methods, and ticket links for event tickets can change/i,
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/price/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/quantity/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/event date/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/ticket stage/i)).not.toBeInTheDocument();

    await user.clear(screen.getByLabelText(/quantity/i));
    await user.type(screen.getByLabelText(/quantity/i), "9");
    await user.click(
      screen.getAllByRole("button", { name: /remove image/i })[0],
    );
    await act(async () => {
      queryForm().requestSubmit();
    });
    await waitFor(() => expect(mocks.updateProduct).toHaveBeenCalled());
    const sent = mocks.updateProduct.mock.calls[0][1];
    expect(Object.keys(sent).sort()).toEqual(
      [...LIVE_EDIT_KEYS, "expectedQuantity", "quantity"].sort(),
    );
    expect(sent.acceptedPaymentMethods).toEqual(["USDC"]);
    expect(sent.quantity).toBe(9);
    expect(sent.expectedQuantity).toBe(10);
    expect(sent.img).toBe("https://example.com/old-back.jpg");
    expect(sent.img2).toBe(null);
  });
});

// A store in Events AND other areas. Its Hoodies aren't tickets, so a
// ticket stage there is misleading -- and saving one would mint tickets for
// them. The stage belongs to products with a category filed under Events.
describe("ProductForm — event stage in a store with Events and other areas", () => {
  const EVENTS = { id: 15, slug: "events", name: "Events" };
  const FASHION = { id: 1, slug: "fashion", name: "Fashion" };

  beforeEach(() => {
    mocks.fetchMyStoreProfile.mockResolvedValue({
      tenantSlug: "vip",
      area: FASHION,
      areas: [EVENTS, FASHION],
    });
    mocks.fetchMyCategories.mockResolvedValue([
      { id: 10, title: "Tickets", areaId: EVENTS.id },
      { id: 11, title: "Hoodies", areaId: FASHION.id },
    ]);
  });

  const areaToggle = (name: string) =>
    screen.getByRole("button", { name: new RegExp(`^${name}`) });

  it("shows no ticket stage, and sends none, for a product in a Fashion category", async () => {
    const user = userEvent.setup();
    renderForm();
    await waitFor(() => expect(areaToggle("Fashion")).toBeInTheDocument());
    expect(screen.queryByLabelText(/ticket stage/i)).not.toBeInTheDocument();

    await fillRequired(user);
    await user.click(areaToggle("Fashion"));
    await user.click(screen.getByLabelText("Hoodies"));
    expect(screen.queryByLabelText(/ticket stage/i)).not.toBeInTheDocument();

    // In a non-ticket listing there is no required event date; the test is
    // only checking that no ticket metadata is sent.

    await user.click(screen.getByRole("button", { name: /add product/i }));
    await waitFor(() => expect(mocks.createProduct).toHaveBeenCalled());
    expect(mocks.createProduct.mock.calls[0][0].eventStage).toBeNull();
  });

  it("shows the ticket stage once an Events category is ticked, and sends it", async () => {
    const user = userEvent.setup();
    renderForm();
    await waitFor(() => expect(areaToggle("Events")).toBeInTheDocument());

    await fillRequired(user);
    await user.click(screen.getByLabelText("Tickets"));
    expect(await screen.findByLabelText(/ticket stage/i)).toBeInTheDocument();
    await user.type(
      screen.getByLabelText(/location link/i),
      "https://maps.example/secret-venue",
    );
    await user.type(
      screen.getByLabelText(/music link/i),
      "https://soundcloud.com/private-set",
    );
    const eventDate = screen.getByLabelText(/event end date/i);
    await user.clear(eventDate);
    await user.type(eventDate, "2026-10-01");

    await user.click(screen.getByRole("button", { name: /add product/i }));
    await waitFor(() => expect(mocks.createProduct).toHaveBeenCalled());
    expect(mocks.createProduct.mock.calls[0][0].eventStage).toBe("upcoming");
    expect(mocks.createProduct.mock.calls[0][0]).toMatchObject({
      locationLink: "https://maps.example/secret-venue",
      musicLink: "https://soundcloud.com/private-set",
    });
  });

  // Once a product is live, the store is no longer allowed to edit this
  // ticket metadata. The only fields left open are the stock-facing ones.
  it("locks an existing uncategorised ticket's stage when it's edited", async () => {
    mocks.fetchMyProducts.mockResolvedValue([
      {
        id: 7,
        tenantSlug: "ivana-dev",
        title: "Habix WRHSE Giveaway",
        price: "3",
        quantity: 10,
        eventStage: "early_bird",
        areaId: EVENTS.id,
        eventDate: "2026-10-01T00:00:00.000Z",
        musicLink: "https://soundcloud.com/private-set",
        locationLink: "https://maps.example/secret-venue",
        categories: [],
        subCategories: [],
      },
    ]);
    mocks.updateProduct.mockResolvedValue({ id: 7 });
    render(
      <MemoryRouter initialEntries={["/account/store/products/7/edit"]}>
        <Routes>
          <Route
            path="/account/store/products/:id/edit"
            element={<ProductForm />}
          />
          <Route path="/account/store/products" element={<div>list</div>} />
        </Routes>
      </MemoryRouter>,
    );

    // fetchMyProducts resolves asynchronously; wait for the product to
    // actually load (and the form to render) before asserting on it.
    expect(await screen.findByLabelText(/title/i)).toHaveValue(
      "Habix WRHSE Giveaway",
    );
    expect(screen.queryByLabelText(/ticket stage/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/event date/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/music link/i)).toHaveValue(
      "https://soundcloud.com/private-set",
    );
    expect(screen.getByLabelText(/location link/i)).toHaveValue(
      "https://maps.example/secret-venue",
    );

    await act(async () => {
      queryForm().requestSubmit();
    });
    await waitFor(() => expect(mocks.updateProduct).toHaveBeenCalled());
    const sent = mocks.updateProduct.mock.calls[0][1];
    expect(Object.keys(sent).sort()).toEqual(LIVE_EDIT_KEYS);
    expect(sent).not.toHaveProperty("quantity");
    expect(sent.acceptedPaymentMethods).toEqual(["USDC"]);
    expect(sent.musicLink).toBe("https://soundcloud.com/private-set");
    expect(sent.locationLink).toBe("https://maps.example/secret-venue");
    expect(sent).not.toHaveProperty("title");
    expect(sent).not.toHaveProperty("eventStage");
    expect(sent).not.toHaveProperty("eventDate");
  });

  it("does not expose title or other metadata for live edits", async () => {
    const user = userEvent.setup();
    mocks.fetchMyProducts.mockResolvedValue([
      {
        id: 7,
        tenantSlug: "ivana-dev",
        title: "Habix WRHSE Giveaway",
        price: "3",
        quantity: 10,
        eventStage: "early_bird",
        areaId: EVENTS.id,
        eventDate: "2026-10-01T00:00:00.000Z",
        categories: [],
        subCategories: [],
        vendor: "Acme",
        description: "Test product",
        isNew: false,
        isConsignment: false,
      },
    ]);
    mocks.updateProduct.mockResolvedValue({ id: 7 });
    render(
      <MemoryRouter initialEntries={["/account/store/products/7/edit"]}>
        <Routes>
          <Route
            path="/account/store/products/:id/edit"
            element={<ProductForm />}
          />
          <Route path="/account/store/products" element={<div>list</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByLabelText(/title/i)).toHaveValue(
      "Habix WRHSE Giveaway",
    );
    expect(screen.getByLabelText(/price/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/quantity/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/event date/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/ticket stage/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/vendor/i)).not.toBeInTheDocument();

    const title = screen.getByLabelText(/title/i);
    expect(title).toHaveAttribute("readonly");
    expect(screen.getByLabelText(/description/i)).toHaveValue("Test product");

    await user.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() => expect(mocks.updateProduct).toHaveBeenCalled());
    const sent = mocks.updateProduct.mock.calls[0][1];
    expect(Object.keys(sent).sort()).toEqual(LIVE_EDIT_KEYS);
    expect(sent.description).toBe("Test product");
    expect(sent).not.toHaveProperty("quantity");
    expect(sent.acceptedPaymentMethods).toEqual(["USDC"]);
    expect(sent).not.toHaveProperty("title");
    expect(sent).not.toHaveProperty("eventStage");
    expect(sent).not.toHaveProperty("eventDate");
    expect(sent).not.toHaveProperty("vendor");
  });

  it("drops the ticket stage again when the Events category is unticked", async () => {
    const user = userEvent.setup();
    renderForm();
    await waitFor(() => expect(areaToggle("Events")).toBeInTheDocument());

    await fillRequired(user);
    await user.click(screen.getByLabelText("Tickets"));
    await screen.findByLabelText(/ticket stage/i);
    const eventDate = screen.getByLabelText(/event end date/i);
    await user.clear(eventDate);
    await user.type(eventDate, "2026-10-01");
    await user.click(screen.getByLabelText("Tickets"));
    expect(screen.queryByLabelText(/ticket stage/i)).not.toBeInTheDocument();
    await user.selectOptions(
      screen.getByLabelText(/store area/i),
      String(FASHION.id),
    );

    await user.click(screen.getByRole("button", { name: /add product/i }));
    await waitFor(() => expect(mocks.createProduct).toHaveBeenCalled());
    expect(mocks.createProduct.mock.calls[0][0].eventStage).toBeNull();
    expect(mocks.createProduct.mock.calls[0][0].areaId).toBe(FASHION.id);
  });
});
