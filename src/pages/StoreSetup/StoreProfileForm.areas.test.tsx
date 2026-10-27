import { renderWithQueryClient as rtlRender } from "../../test/renderWithQueryClient";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import type { ReactElement } from "react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import StoreProfileForm from "./StoreProfileForm";
import { STORE_SAVED_EVENT } from "./StoreReviewStatus";
import walletReducer from "../../redux/walletSlice";

// A store can be listed in several areas. These pin what the form sends,
// since the API takes the FIRST slug as the store's primary area.

const mocks = vi.hoisted(() => ({
  fetchAreas: vi.fn(),
  fetchMyStoreProfile: vi.fn(),
  createStorePublicationFeeIntent: vi.fn(),
  setMyStoreProfile: vi.fn(),
  renewStorePublication: vi.fn(),
  fetchMyCategories: vi.fn(),
  fetchMyProducts: vi.fn(),
  createCategory: vi.fn(),
  loadDeliveryLocations: vi.fn(),
  payIntent: vi.fn(),
  showToast: vi.fn(),
}));

vi.mock("../../lib/toastStore", async (importOriginal) => ({
  ...(await importOriginal()),
  showToast: (...args: unknown[]) => mocks.showToast(...args),
}));

vi.mock("../../api/marketplaceApi", () => ({ fetchAreas: mocks.fetchAreas }));
vi.mock("../../lib/deliveryLocations", () => ({
  SUPPORTED_COUNTRIES: ["KE"],
  getCountryName: (code: string) => (code === "KE" ? "Kenya" : code),
  loadDeliveryLocations: (...args: unknown[]) =>
    mocks.loadDeliveryLocations(...args),
}));
vi.mock("../../api/storeProfileApi", () => ({
  fetchMyStoreProfile: mocks.fetchMyStoreProfile,
  createStorePublicationFeeIntent: mocks.createStorePublicationFeeIntent,
  setMyStoreProfile: mocks.setMyStoreProfile,
  renewStorePublication: mocks.renewStorePublication,
}));
vi.mock("../../hooks/payment/useIntentPayment", () => ({
  default: () => ({ loading: false, error: null, payIntent: mocks.payIntent }),
}));
vi.mock("../../api/storeApi", () => ({
  fetchMyCategories: mocks.fetchMyCategories,
  fetchMyProducts: mocks.fetchMyProducts,
  createCategory: mocks.createCategory,
}));
vi.mock("../../components/ImageField/ImageField", () => ({
  default: () => null,
}));
vi.mock("./StoreSessionContext", () => ({
  useOptionalStoreSession: () => ({ tenantSlug: "shop-a" }),
}));

const AREAS = [
  { id: 1, slug: "events", name: "Events" },
  { id: 2, slug: "fashion", name: "Fashion" },
  { id: 3, slug: "accessories", name: "Accessories" },
  { id: 4, slug: "beauty", name: "Beauty" },
  { id: 5, slug: "food", name: "Food" },
];

const store = {
  name: "Shop A",
  shippingScope: "GLOBAL",
  isPublic: true,
  tenantSlug: "shop-a",
  area: AREAS[1],
  areas: [AREAS[1]],
};

const openAreas = () => {
  fireEvent.click(screen.getByRole("tab", { name: "Areas" }));
  const picker = document.querySelector<HTMLElement>(
    '[aria-labelledby~="area-label"]',
  );
  if (!picker) throw new Error("the area picker is not on screen");
  fireEvent.mouseDown(picker);
};

const option = (name: string | RegExp) => screen.getByRole("option", { name });

const render = (ui: ReactElement) =>
  rtlRender(
    <Provider store={configureStore({ reducer: { wallet: walletReducer } })}>
      {ui}
    </Provider>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchAreas.mockResolvedValue(AREAS);
  mocks.fetchMyStoreProfile.mockResolvedValue(store);
  mocks.setMyStoreProfile.mockImplementation(async (form) => ({
    ...store,
    ...form,
  }));
  mocks.loadDeliveryLocations.mockResolvedValue({
    states: [{ name: "Nairobi County", isoCode: "KE-30", cities: ["Nairobi"] }],
  });
  mocks.fetchMyCategories.mockResolvedValue([]);
  mocks.fetchMyProducts.mockResolvedValue([]);
  mocks.createCategory.mockResolvedValue({
    id: 10,
    title: "Tickets",
    areaId: 1,
  });
});

describe("StoreProfileForm — areas", () => {
  it("updates the cached profile after the first store setup save", async () => {
    const user = userEvent.setup();
    mocks.fetchMyStoreProfile.mockResolvedValue(null);

    const { queryClient } = render(<StoreProfileForm />);
    await screen.findByLabelText(/store name/i);
    await user.type(screen.getByLabelText(/store name/i), "First Store");

    openAreas();
    await user.click(option(/events/i));
    await user.keyboard("{Escape}");
    fireEvent.click(screen.getByRole("tab", { name: "Store details" }));

    await user.click(screen.getByRole("combobox", { name: /^shipping$/i }));
    await user.click(screen.getByRole("option", { name: /global/i }));
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    await screen.findByText(/store information saved/i);

    expect(queryClient.getQueryData(["merchant-store-profile-data"])).toEqual({
      areas: AREAS,
      store: expect.objectContaining({ name: "First Store" }),
      products: [],
    });
  }, 60_000);

  it("offers every area as a checkbox, with the store's current areas ticked", async () => {
    render(<StoreProfileForm />);
    await screen.findByLabelText(/store name/i);
    openAreas();

    expect(within(option(/fashion/i)).getByRole("checkbox")).toBeChecked();
    expect(within(option(/events/i)).getByRole("checkbox")).not.toBeChecked();
    expect(
      within(option(/accessories/i)).getByRole("checkbox"),
    ).not.toBeChecked();
    expect(within(option(/beauty/i)).getByRole("checkbox")).not.toBeChecked();
    expect(within(option(/food/i)).getByRole("checkbox")).not.toBeChecked();
  });

  it("saves the store city and country with its area profile", async () => {
    const user = userEvent.setup();
    render(<StoreProfileForm />);
    await screen.findByLabelText(/store name/i);
    await user.click(screen.getByRole("tab", { name: "Areas" }));

    await user.click(
      screen.getByRole("combobox", { name: "Location country" }),
    );
    await user.click(await screen.findByRole("option", { name: "Kenya" }));
    await waitFor(() =>
      expect(mocks.loadDeliveryLocations).toHaveBeenCalledWith("KE"),
    );

    const cityInput = screen.getByRole("combobox", { name: "City" });
    await user.type(cityInput, "Nai");
    await user.click(await screen.findByRole("option", { name: "Nairobi" }));
    await user.click(screen.getByRole("button", { name: /save areas/i }));

    await waitFor(() => expect(mocks.setMyStoreProfile).toHaveBeenCalled());
    expect(mocks.setMyStoreProfile.mock.calls[0][0]).toEqual(
      expect.objectContaining({
        locationCountry: "KE",
        locationCity: "Nairobi",
      }),
    );
  });

  it("saves Beauty and Food from the store profile area picker", async () => {
    const user = userEvent.setup();
    render(<StoreProfileForm />);
    await screen.findByLabelText(/store name/i);

    openAreas();
    await user.click(option(/fashion/i));
    await user.click(option(/food/i));
    await user.click(option(/beauty/i));
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: /save areas/i }));

    await waitFor(() => expect(mocks.setMyStoreProfile).toHaveBeenCalled());
    expect(mocks.setMyStoreProfile.mock.calls[0][0].areaSlugs).toEqual([
      "beauty",
      "food",
    ]);
    expect(mocks.createCategory).not.toHaveBeenCalled();
  });

  it("saves several areas, in the list's order rather than click order", async () => {
    const user = userEvent.setup();
    render(<StoreProfileForm />);
    await screen.findByLabelText(/store name/i);

    openAreas();
    await user.click(option(/accessories/i));
    await user.click(option(/events/i));
    await user.keyboard("{Escape}");

    await user.click(screen.getByRole("button", { name: /save areas/i }));

    await waitFor(() => expect(mocks.setMyStoreProfile).toHaveBeenCalled());
    expect(mocks.setMyStoreProfile.mock.calls[0][0].areaSlugs).toEqual([
      "events",
      "fashion",
      "accessories",
    ]);
    expect(mocks.createCategory).toHaveBeenCalledWith(
      { title: "Tickets", areaId: AREAS[0].id },
      expect.any(String),
    );
  });

  it("keeps the selected areas when the save response only includes the primary area", async () => {
    const user = userEvent.setup();
    mocks.setMyStoreProfile.mockResolvedValue({
      ...store,
      area: AREAS[0],
      areas: undefined,
    });

    render(<StoreProfileForm />);
    await screen.findByLabelText(/store name/i);

    openAreas();
    await user.click(option(/accessories/i));
    await user.click(option(/events/i));
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: /save areas/i }));

    await waitFor(() =>
      expect(screen.getByText(/Areas saved/i)).toBeInTheDocument(),
    );
    openAreas();
    expect(within(option(/events/i)).getByRole("checkbox")).toBeChecked();
    expect(within(option(/fashion/i)).getByRole("checkbox")).toBeChecked();
    expect(within(option(/accessories/i)).getByRole("checkbox")).toBeChecked();
  });

  it("refuses to save with no area ticked", async () => {
    const user = userEvent.setup();
    render(<StoreProfileForm />);
    await screen.findByLabelText(/store name/i);

    openAreas();
    await user.click(option(/fashion/i));
    await user.keyboard("{Escape}");

    await user.click(screen.getByRole("button", { name: /save areas/i }));

    expect(
      await screen.findByText(/choose at least one area/i),
    ).toBeInTheDocument();
    expect(mocks.setMyStoreProfile).not.toHaveBeenCalled();
  });

  it("reads a store from an API that still returns a single area", async () => {
    mocks.fetchMyStoreProfile.mockResolvedValue({
      ...store,
      areas: undefined,
      area: AREAS[0],
    });
    render(<StoreProfileForm />);
    await screen.findByLabelText(/store name/i);
    openAreas();

    expect(within(option(/events/i)).getByRole("checkbox")).toBeChecked();
  });

  it("blocks removing an area that still has products", async () => {
    const user = userEvent.setup();
    mocks.fetchMyStoreProfile.mockResolvedValue({
      ...store,
      areas: [AREAS[0], AREAS[1]],
      area: AREAS[0],
    });
    mocks.fetchMyProducts.mockResolvedValue([
      { id: 22, title: "Jacket", categories: [{ id: 8, areaId: AREAS[1].id }] },
    ]);

    render(<StoreProfileForm />);
    await screen.findByLabelText(/store name/i);
    openAreas();
    await user.click(option(/fashion/i));
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: /save areas/i }));

    expect(
      await screen.findByRole("dialog", {
        name: /archive products before removing this area/i,
      }),
    ).toHaveTextContent(/1 product is filed under Fashion/i);
    expect(mocks.setMyStoreProfile).not.toHaveBeenCalled();
  });

  it("blocks removing an area that an uncategorised product is filed under directly", async () => {
    const user = userEvent.setup();
    mocks.fetchMyStoreProfile.mockResolvedValue({
      ...store,
      areas: [AREAS[0], AREAS[1]],
      area: AREAS[0],
    });
    mocks.fetchMyProducts.mockResolvedValue([
      { id: 23, title: "Jacket", categories: [], areaId: AREAS[1].id },
      // In another area, so it doesn't count.
      { id: 24, title: "Hat", categories: [], areaId: AREAS[0].id },
    ]);

    render(<StoreProfileForm />);
    await screen.findByLabelText(/store name/i);
    openAreas();
    await user.click(option(/fashion/i));
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: /save areas/i }));

    expect(
      await screen.findByRole("dialog", {
        name: /archive products before removing this area/i,
      }),
    ).toHaveTextContent(/1 product is filed under Fashion/i);
    expect(mocks.setMyStoreProfile).not.toHaveBeenCalled();
  });

  it("gates a private-to-public save behind the 150 USDC payment dialog", async () => {
    const user = userEvent.setup();
    mocks.fetchMyStoreProfile.mockResolvedValue({ ...store, isPublic: false });

    render(<StoreProfileForm />);
    await screen.findByLabelText(/store name/i);

    await user.click(
      screen.getByRole("combobox", { name: /store visibility/i }),
    );
    await user.click(screen.getByRole("option", { name: /public/i }));
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    expect(
      await screen.findByText(/public store listing/i),
    ).toBeInTheDocument();
    // The fee, then the total with the 1.6% transaction fee.
    expect(
      within(screen.getByRole("dialog")).getByText(/^150 USDC$/),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("dialog")).getByText("152.40 USDC"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /pay with usdc/i }),
    ).toBeInTheDocument();
    expect(mocks.setMyStoreProfile).not.toHaveBeenCalled();
  });

  it("goes public again without a fee while the paid year hasn't ended", async () => {
    const user = userEvent.setup();
    const paidUntil = new Date(
      Date.now() + 60 * 24 * 60 * 60 * 1000,
    ).toISOString();
    mocks.fetchMyStoreProfile.mockResolvedValue({
      ...store,
      isPublic: false,
      status: "APPROVED",
      publicationFeePaidUntil: paidUntil,
    });

    render(<StoreProfileForm />);
    await screen.findByLabelText(/store name/i);

    await user.click(
      screen.getByRole("combobox", { name: /store visibility/i }),
    );
    await user.click(screen.getByRole("option", { name: /public/i }));
    expect(screen.getByText(/so there's no fee/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    await waitFor(() => expect(mocks.setMyStoreProfile).toHaveBeenCalled());
    expect(mocks.setMyStoreProfile.mock.calls[0][0]).toMatchObject({
      isPublic: true,
      publicationFeeIntentId: undefined,
    });
    expect(screen.queryByRole("button", { name: /pay with usdc/i })).toBeNull();
  });

  it("keeps the private link and QR available while a public application is pending", async () => {
    mocks.fetchMyStoreProfile.mockResolvedValue({
      ...store,
      status: "PENDING",
      shareToken: "pending-share-token",
    });

    render(<StoreProfileForm />);
    await screen.findByLabelText(/private store link/i);

    expect(
      screen.getByDisplayValue(/\/store\/private\/pending-share-token/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /qr code/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /save changes/i }),
    ).not.toBeInTheDocument();
  });

  it("gates a rejected public store's next save behind a new publication payment", async () => {
    const user = userEvent.setup();
    mocks.fetchMyStoreProfile.mockResolvedValue({
      ...store,
      status: "REJECTED",
      reviewNote: "Please add more product detail.",
    });

    render(
      <MemoryRouter>
        <StoreProfileForm />
      </MemoryRouter>,
    );
    await screen.findByLabelText(/store name/i);

    await user.click(screen.getByRole("button", { name: /save changes/i }));

    expect(
      await screen.findByText(/public store listing/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /pay with usdc/i }),
    ).toBeInTheDocument();
    expect(mocks.setMyStoreProfile).not.toHaveBeenCalled();
  });

  it("offers a renewal in the last 30 days of a public store's paid year", async () => {
    const user = userEvent.setup();
    const inTenDays = new Date(Date.now() + 10 * 86_400_000).toISOString();
    mocks.fetchMyStoreProfile.mockResolvedValue({
      ...store,
      status: "APPROVED",
      publicationFeePaidUntil: inTenDays,
    });

    render(<StoreProfileForm />);
    await screen.findByLabelText(/store name/i);

    expect(screen.getByText(/renew for another year/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /renew now/i }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Renewal")).toBeInTheDocument();
    expect(within(dialog).getByText(/^150 USDC$/)).toBeInTheDocument();
    expect(within(dialog).getByText("152.40 USDC")).toBeInTheDocument();
  });

  it("shows no renewal prompt while a public store has months left", async () => {
    const inSixMonths = new Date(Date.now() + 180 * 86_400_000).toISOString();
    mocks.fetchMyStoreProfile.mockResolvedValue({
      ...store,
      status: "APPROVED",
      publicationFeePaidUntil: inSixMonths,
    });

    render(<StoreProfileForm />);
    await screen.findByLabelText(/store name/i);

    expect(
      screen.queryByRole("button", { name: /renew now/i }),
    ).not.toBeInTheDocument();
  });

  it("tells a merchant whose listing lapsed how to get it back", async () => {
    mocks.fetchMyStoreProfile.mockResolvedValue({
      ...store,
      status: "APPROVED",
      isPublic: false,
      publicationFeePaidUntil: "2026-09-01T00:00:00.000Z",
      publicationLapsedAt: "2026-09-02T00:00:00.000Z",
    });

    render(<StoreProfileForm />);
    await screen.findByLabelText(/store name/i);

    expect(
      screen.getByText(/annual public listing fee ran out/i),
    ).toHaveTextContent(/without a new review/i);
  });

  it("rerenders as private when the store setup recovery save completes", async () => {
    mocks.fetchMyStoreProfile.mockResolvedValue({
      ...store,
      status: "REJECTED",
      reviewNote: "Please add more product detail.",
    });

    render(
      <MemoryRouter>
        <StoreProfileForm />
      </MemoryRouter>,
    );
    await screen.findByText("Not approved", { selector: "strong" });

    await act(async () => {
      window.dispatchEvent(
        new CustomEvent(STORE_SAVED_EVENT, {
          detail: { ...store, status: "APPROVED", isPublic: false },
        }),
      );
    });

    expect(
      await screen.findByText("Private store", { selector: "strong" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Not approved", { selector: "strong" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("combobox", { name: /store visibility/i }),
    ).toHaveTextContent(/private/i);
  });
});

describe("StoreProfileForm — refined tabs", () => {
  it("exposes only the selected panel and preserves drafts across tabs", async () => {
    const user = userEvent.setup();
    render(<StoreProfileForm />);
    const name = await screen.findByLabelText(/store name/i);
    await user.clear(name);
    await user.type(name, "Updated Shop");
    const details = screen.getByRole("tabpanel", { name: "Store details" });
    expect(details).toBeVisible();
    await user.click(screen.getByRole("tab", { name: "Areas" }));
    expect(details).not.toBeVisible();
    expect(screen.getByRole("tabpanel", { name: "Areas" })).toBeVisible();
    expect(
      screen.queryByRole("combobox", { name: "Shipping" }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "Store details" }));
    expect(name).toHaveValue("Updated Shop");
    expect(screen.getByRole("tab", { name: "Store details" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("copies the private link without submitting the form", async () => {
    const user = userEvent.setup();
    const writeText = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue();
    mocks.fetchMyStoreProfile.mockResolvedValue({
      ...store,
      isPublic: false,
      shareToken: "share-token",
    });
    render(<StoreProfileForm />);
    const link = await screen.findByLabelText("Private store link");
    expect(link).toHaveAttribute("readonly");
    await user.click(screen.getByRole("button", { name: "Copy" }));
    expect(writeText).toHaveBeenCalledWith((link as HTMLInputElement).value);
    expect(mocks.setMyStoreProfile).not.toHaveBeenCalled();
    writeText.mockRestore();
  });

  it("won't let Save changes quietly drop unsaved area changes", async () => {
    const user = userEvent.setup();
    render(<StoreProfileForm />);
    await screen.findByLabelText(/store name/i);

    openAreas();
    await user.click(option(/food/i));
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(
      await screen.findByText(/area changes aren't saved yet/i),
    ).toBeInTheDocument();
    expect(mocks.setMyStoreProfile).not.toHaveBeenCalled();
    expect(screen.getByRole("tab", { name: "Areas" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("confirms a copied private link, and says so when copying fails", async () => {
    const user = userEvent.setup();
    const writeText = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockRejectedValueOnce(new Error("denied"))
      .mockResolvedValueOnce();
    mocks.fetchMyStoreProfile.mockResolvedValue({
      ...store,
      isPublic: false,
      shareToken: "share-token",
    });
    render(<StoreProfileForm />);
    await screen.findByLabelText("Private store link");
    await user.click(screen.getByRole("button", { name: "Copy" }));
    await waitFor(() =>
      expect(mocks.showToast).toHaveBeenLastCalledWith(
        expect.stringMatching(/Couldn't copy the link/),
        "error",
      ),
    );
    await user.click(screen.getByRole("button", { name: "Copy" }));
    await waitFor(() =>
      expect(mocks.showToast).toHaveBeenLastCalledWith(
        "Private store link copied.",
        "success",
      ),
    );
    writeText.mockRestore();
  });

  it("saves donation settings and clears the reason when donations are disabled", async () => {
    const user = userEvent.setup();
    render(<StoreProfileForm />);
    await screen.findByLabelText(/store name/i);
    await user.click(screen.getByRole("combobox", { name: "Donations" }));
    await user.click(screen.getByRole("option", { name: "Accept donations" }));
    await user.click(screen.getByRole("combobox", { name: "Donation reason" }));
    await user.click(screen.getByRole("option", { name: "Community support" }));
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await screen.findByText("Store information saved.");
    expect(mocks.setMyStoreProfile).toHaveBeenLastCalledWith(
      expect.objectContaining({
        acceptsDonations: true,
        donationReason: "Community support",
      }),
    );
    await user.click(screen.getByRole("combobox", { name: "Donations" }));
    await user.click(screen.getByRole("option", { name: "Donations off" }));
    expect(
      screen.queryByRole("combobox", { name: "Donation reason" }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(mocks.setMyStoreProfile).toHaveBeenLastCalledWith(
        expect.objectContaining({
          acceptsDonations: false,
          donationReason: "",
        }),
      ),
    );
  });
});

describe("StoreProfileForm — public store link", () => {
  it("gives a live public store its own link and QR code", async () => {
    render(<StoreProfileForm />);
    fireEvent.click(await screen.findByRole("tab", { name: "Store details" }));
    const link = await screen.findByRole("textbox", { name: "Store link" });
    expect((link as HTMLInputElement).value).toMatch(/\/store\/shop-a$/);
    expect(screen.getByRole("button", { name: "QR code" })).toBeVisible();
  });

  it("shows no public link while the store is still private", async () => {
    mocks.fetchMyStoreProfile.mockResolvedValue({ ...store, isPublic: false });
    render(<StoreProfileForm />);
    fireEvent.click(await screen.findByRole("tab", { name: "Store details" }));
    await screen.findByRole("tabpanel", { name: "Store details" });
    expect(screen.queryByRole("textbox", { name: "Store link" })).toBeNull();
  });
});
