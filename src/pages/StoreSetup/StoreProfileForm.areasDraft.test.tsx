import { renderWithQueryClient as rtlRender } from "../../test/renderWithQueryClient";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import StoreProfileForm from "./StoreProfileForm";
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
  fetchArchivedProducts: vi.fn().mockResolvedValue([]),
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
  fetchArchivedProducts: mocks.fetchArchivedProducts,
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

describe("StoreProfileForm: saving areas only", () => {
  it("uses the saved location country for a local store missing a shipping country", async () => {
    mocks.fetchMyStoreProfile.mockResolvedValueOnce({
      ...store,
      shippingScope: "LOCAL",
      country: null,
      locationCountry: "KE",
      locationCity: "Nairobi",
    });
    const user = userEvent.setup();
    render(<StoreProfileForm />);
    await screen.findByLabelText(/store name/i);

    expect(
      screen.getByRole("combobox", { name: "Shipping country" }),
    ).toHaveTextContent("Kenya");
    await user.click(screen.getByRole("button", { name: /save changes/i }));

    await screen.findByText(/store information saved/i);
    expect(mocks.setMyStoreProfile.mock.calls[0][0].country).toBe("KE");
  });

  it("keeps unsaved Details edits when only the areas are saved", async () => {
    const user = userEvent.setup();
    render(<StoreProfileForm />);
    const name = await screen.findByLabelText(/store name/i);
    await user.clear(name);
    await user.type(name, "Shop A renamed");

    openAreas();
    await user.click(option(/beauty/i));
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: /save areas/i }));
    await waitFor(() => expect(mocks.setMyStoreProfile).toHaveBeenCalled());
    // The Areas tab saves the persisted name, not the unsaved edit...
    expect(mocks.setMyStoreProfile.mock.calls[0][0].name).toBe("Shop A");

    // ...and must not throw the edit away from the Details form.
    await user.click(screen.getByRole("tab", { name: /details/i }));
    expect(await screen.findByLabelText(/store name/i)).toHaveValue(
      "Shop A renamed",
    );
  });

  it("blocks removing an area referenced by an archived product", async () => {
    const user = userEvent.setup();
    mocks.fetchMyStoreProfile.mockResolvedValue({
      ...store,
      areas: [AREAS[0], AREAS[1]],
      area: AREAS[0],
    });
    mocks.fetchArchivedProducts.mockResolvedValue([
      { id: 25, title: "Archived jacket", categories: [], areaId: AREAS[1].id },
    ]);

    render(<StoreProfileForm />);
    await screen.findByLabelText(/store name/i);
    openAreas();
    await user.click(option(/fashion/i));
    await user.keyboard("{Escape}");
    await user.click(screen.getByRole("button", { name: /save areas/i }));

    expect(
      await screen.findByRole("dialog", {
        name: /move or delete products before removing this area/i,
      }),
    ).toHaveTextContent(/1 product is filed under Fashion/i);
    expect(mocks.setMyStoreProfile).not.toHaveBeenCalled();
  });
});
