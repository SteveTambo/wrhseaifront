import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";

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
  useStoreSession: () => ({ tenantSlug: "ivana-dev", tenantApiKey: "k" }),
}));

// The uploader pulls in the Cloudinary widget script; irrelevant here.
vi.mock("../../components/ImageField/ImageField", () => ({
  default: () => <div data-testid="image-field" />,
}));

let ProductForm;

beforeEach(async () => {
  vi.clearAllMocks();
  mocks.fetchMyCategories.mockResolvedValue([]);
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

// Fills every field the browser's own required-field validation blocks
// on, so the submit actually reaches the API call. Title AND price are
// both marked required in the markup — filling only one leaves
// reportValidity() false and the submit returns before doing anything,
// which looks identical to the guard under test.
const fillRequired = async (user) => {
  const title = screen.getByLabelText(/title/i);
  await user.clear(title);
  await user.type(title, "HBX Artist Campaign");

  const price = screen.getByLabelText(/price/i);
  await user.clear(price);
  await user.type(price, "4.97");
};

// In Events alongside another area: any one of them being Events is enough.
const eventsStore = {
  tenantSlug: "ivana-dev",
  area: { slug: "fashion" },
  areas: [{ slug: "events" }, { slug: "fashion" }],
};
const fashionStore = { tenantSlug: "habix-test-2", area: { slug: "fashion" }, areas: [{ slug: "fashion" }] };

describe("ProductForm — event stage", () => {
  it("sends the ticket stage for a store in the events area", async () => {
    const user = userEvent.setup();
    mocks.fetchMyStoreProfile.mockResolvedValue(eventsStore);
    renderForm();

    await screen.findByLabelText(/ticket stage/i);
    await fillRequired(user);
    await user.click(screen.getByRole("button", { name: /add product/i }));

    await waitFor(() => expect(mocks.createProduct).toHaveBeenCalled());
    expect(mocks.createProduct.mock.calls[0][0]).toMatchObject({
      eventStage: "upcoming",
    });
  });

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

  // THE REGRESSION. Before the fix this submitted happily and posted
  // eventStage: null for a store that sells tickets.
  it("refuses to submit while the store profile is still loading", async () => {
    const user = userEvent.setup();
    let resolveProfile;
    mocks.fetchMyStoreProfile.mockReturnValue(
      new Promise((res) => {
        resolveProfile = res;
      }),
    );
    renderForm();

    await fillRequired(user);

    const form = document.querySelector("form");
    const submit = screen.getByRole("button", { name: /add product/i });

    // The substantive assertion first, and it deliberately bypasses the
    // button by submitting the form directly. Disabling the control is
    // only the visible half of the fix; if the submit handler itself
    // stopped guarding, a keyboard Enter or a programmatic submit would
    // still post eventStage: null and mint a listing that admits nobody.
    // Asserting on what reaches the API keeps that hole closed.
    form.requestSubmit();
    await new Promise((r) => setTimeout(r, 50));
    expect(mocks.createProduct).not.toHaveBeenCalled();

    await user.click(submit);
    expect(mocks.createProduct).not.toHaveBeenCalled();
    expect(submit).toBeDisabled();

    // Once the answer arrives the form becomes usable and carries the stage.
    resolveProfile(eventsStore);
    await screen.findByLabelText(/ticket stage/i);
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
    mocks.fetchMyStoreProfile.mockRejectedValue(new Error("network"));
    renderForm();

    expect(await screen.findByText(/couldn't load your store profile/i)).toBeInTheDocument();
  });
});
