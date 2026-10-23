import { beforeEach, describe, expect, it, vi } from "vitest";
import { persistStoreProfile, submitStoreProfile } from "./storeProfileActions";
import type {
  PersistStore,
  PersistStoreOptions,
  StoreProfileActionContext,
} from "./storeProfileActionTypes";
import type { FormEvent } from "react";

const mocks = vi.hoisted(() => ({
  renewStorePublication: vi.fn(),
  setMyStoreProfile: vi.fn(),
  createCategory: vi.fn(),
  fetchMyCategories: vi.fn(),
}));

vi.mock("../../api/storeProfileApi", () => ({
  renewStorePublication: mocks.renewStorePublication,
  setMyStoreProfile: mocks.setMyStoreProfile,
}));
vi.mock("../../api/storeApi", () => ({
  createCategory: mocks.createCategory,
  fetchMyCategories: mocks.fetchMyCategories,
}));

/** These tests pass only the fields each case exercises. */
const asOptions = (options: object): PersistStoreOptions =>
  options as unknown as PersistStoreOptions;

describe("persistStoreProfile", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.setMyStoreProfile.mockResolvedValue({ id: 7, areas: [] });
    mocks.fetchMyCategories.mockResolvedValue([
      { title: " screenings ", areaId: 20 },
      { title: "Snacks", areaId: 30 },
      { title: "Drinks", areaId: 30 },
    ]);
  });

  it("does not duplicate default categories when cinema and food are selected", async () => {
    const areas = [
      { id: 20, slug: "cinema" },
      { id: 30, slug: "food" },
    ];
    const options = {
      areaSlugs: ["cinema", "food"],
      saveAreas: true,
      publicationFee: null,
      form: { name: "Cinema store", areaSlugs: ["cinema", "food"] },
      store: { id: 7, name: "Cinema store" },
      areas,
      tenantSlug: "cinema-store",
      setSaving: vi.fn(),
      setSavingAreas: vi.fn(),
      setSavedAreaSlugs: vi.fn(),
      setError: vi.fn(),
      updateProfileCache: vi.fn(),
      setStore: vi.fn(),
      setShareToken: vi.fn(),
      setSuccess: vi.fn(),
    };

    await persistStoreProfile(asOptions(options));

    expect(mocks.setMyStoreProfile).toHaveBeenCalledWith(
      expect.objectContaining({ areaSlugs: ["cinema", "food"] }),
    );
    expect(mocks.createCategory).not.toHaveBeenCalled();
    expect(options.setSavedAreaSlugs).toHaveBeenCalledWith(["cinema", "food"]);
    expect(options.setSavingAreas).toHaveBeenLastCalledWith(false);
    expect(options.setSuccess).toHaveBeenCalledWith("Areas saved.");
  });

  it("uses the saved location country for a local store with no shipping country", async () => {
    const options = {
      areaSlugs: ["fashion"],
      saveAreas: false,
      publicationFee: undefined,
      form: {
        name: "Shop",
        areaSlugs: ["fashion"],
        shippingScope: "LOCAL",
        country: "",
        locationCountry: "KE",
        locationCity: "Nairobi",
        locationRegion: "",
      },
      store: {
        id: 7,
        name: "Shop",
        shippingScope: "LOCAL",
        country: null,
        locationCountry: "KE",
      },
      areas: [],
      tenantSlug: "shop",
      setSaving: vi.fn(),
      setSavingAreas: vi.fn(),
      setSavedAreaSlugs: vi.fn(),
      setError: vi.fn(),
      updateProfileCache: vi.fn(),
      setStore: vi.fn(),
      setShareToken: vi.fn(),
      setSuccess: vi.fn(),
    };

    await persistStoreProfile(asOptions(options));

    expect(mocks.setMyStoreProfile).toHaveBeenCalledWith(
      expect.objectContaining({ country: "KE" }),
    );
  });
});

describe("submitStoreProfile", () => {
  it("allows a local store to save when its location country is already set", async () => {
    const fail = vi.fn();
    const persistStore = vi.fn<PersistStore>().mockResolvedValue(undefined);
    const options = {
      store: {
        id: 7,
        name: "Shop",
        shippingScope: "LOCAL",
        country: null,
        locationCountry: "KE",
        locationCity: "Nairobi",
        areas: [{ slug: "fashion" }],
      },
      savedAreaSlugs: ["fashion"],
      form: {
        name: "Shop",
        areaSlugs: ["fashion"],
        shippingScope: "LOCAL",
        country: "",
        locationCountry: "KE",
        locationCity: "Nairobi",
        locationRegion: "",
        acceptsDonations: false,
        donationReason: "",
      },
      fail,
      setProfileTab: vi.fn(),
      isUnchangedLegacyLocation: vi.fn(() => true),
      needsPublicationFee: false,
      setPendingSave: vi.fn(),
      setFeeDialogOpen: vi.fn(),
      persistStore,
      setError: vi.fn(),
      setSuccess: vi.fn(),
    } as unknown as StoreProfileActionContext & { persistStore: PersistStore };
    const event = { preventDefault: vi.fn() } as unknown as FormEvent;

    await submitStoreProfile(event, options);

    expect(fail).not.toHaveBeenCalled();
    expect(persistStore).toHaveBeenCalledWith(["fashion"], false, undefined);
  });
});
