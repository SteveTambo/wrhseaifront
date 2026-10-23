import { useCallback, useEffect, useRef, useState, type Dispatch } from "react";
import i18n from "../../i18n";
import "../../i18n/lazy";
import { useQueryClient } from "@tanstack/react-query";
import type { Area } from "../../api/marketplaceApi";
import type { MerchantProduct } from "../../api/storeCatalogSchemas";
import type { StoreProfile } from "../../api/storeProfileApi";
import { useAccountQueryKey } from "../../lib/accountQueryScope";
import { loadDeliveryLocations } from "../../lib/deliveryLocations";
import type { ProductAreaRefs } from "./storeProfileActionTypes";
import { STORE_SAVED_EVENT } from "./StoreReviewStatus";
import { getStoreShippingCountry } from "./storeProfileHelpers";
import type { StoreProfileAction } from "./useStoreProfileDraft";
import { useStoreProfileData } from "./hooks/useStoreProfileData";

function asAreaId(value: unknown): string | number | undefined {
  return typeof value === "string" || typeof value === "number"
    ? value
    : undefined;
}

function productAreaReferences(products: MerchantProduct[]): ProductAreaRefs[] {
  return products.map((product) => {
    const categoryValues = product.categories ?? [];
    return {
      areaId: asAreaId(product.areaId),
      categories: categoryValues.map((category) => ({
        areaId: asAreaId(category.areaId),
      })),
    };
  });
}

function savedAreaSlugs(store: StoreProfile): string[] {
  const refs = store.areas?.length
    ? store.areas
    : store.area
      ? [store.area]
      : [];
  return refs.flatMap((area) => (area.slug ? [area.slug] : []));
}

export default function useStoreProfileDataState(
  dispatchForm: Dispatch<StoreProfileAction>,
  setError: (value: string | null) => void,
  locationCountry: string,
) {
  const [areas, setAreas] = useState<Area[]>([]);
  const [locationStates, setLocationStates] = useState<
    Array<{ isoCode: string; name: string; cities?: string[] }>
  >([]);
  const [store, setStore] = useState<StoreProfile | null>(null);
  const [savedAreaSlugsState, setSavedAreaSlugs] = useState<string[]>([]);
  const [products, setProducts] = useState<ProductAreaRefs[]>([]);
  const [profileProducts, setProfileProducts] = useState<MerchantProduct[]>([]);
  const [shareToken, setShareToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const profileDataQuery = useStoreProfileData();
  const profileQueryKey = useAccountQueryKey(["merchant-store-profile-data"]);
  const queryClient = useQueryClient();

  // The store object an Areas-tab save just wrote to the cache. The profile
  // data effect below would otherwise rebuild the whole draft from it and
  // discard unsaved edits on the Details tab.
  const areasOnlyStoreRef = useRef<StoreProfile | null>(null);

  const updateProfileCache = useCallback(
    (saved: StoreProfile, options?: { areasOnly?: boolean }) => {
      areasOnlyStoreRef.current = options?.areasOnly ? saved : null;
      queryClient.setQueryData<{
        areas: Area[];
        store: StoreProfile | null;
        products: MerchantProduct[];
      }>(profileQueryKey, (current) => ({
        areas: current?.areas ?? areas,
        store: saved,
        products: current?.products ?? profileProducts,
      }));
    },
    [areas, profileProducts, queryClient, profileQueryKey],
  );

  useEffect(() => {
    if (profileDataQuery.isError) {
      setError(
        i18n.t("merchant.useStoreProfileDataState.couldNotLoadYourStore"),
      );
      setLoading(false);
      return;
    }
    const data = profileDataQuery.data;
    if (!data) return;
    setAreas(data.areas);
    setProfileProducts(data.products);
    setProducts(productAreaReferences(data.products));
    const loadedStore = data.store;
    if (loadedStore) {
      const areaSlugs = savedAreaSlugs(loadedStore);
      setStore(loadedStore);
      setSavedAreaSlugs(areaSlugs);
      setShareToken(loadedStore.shareToken || null);
      // React Query copies the cached object, so compare contents, not identity.
      const areasOnlyStore = areasOnlyStoreRef.current;
      if (
        areasOnlyStore &&
        JSON.stringify(areasOnlyStore) === JSON.stringify(loadedStore)
      ) {
        areasOnlyStoreRef.current = null;
        dispatchForm({ type: "areas-saved", areaSlugs });
        setLoading(false);
        return;
      }
      dispatchForm({
        type: "replace",
        form: {
          name: loadedStore.name || "",
          description: loadedStore.description || "",
          logoUrl: loadedStore.logoUrl || "",
          bannerUrl: loadedStore.bannerUrl || "",
          areaSlugs,
          shippingScope: loadedStore.shippingScope || "LOCAL",
          country: getStoreShippingCountry(loadedStore),
          locationCountry: loadedStore.locationCountry || "",
          locationCity: loadedStore.locationCity || "",
          locationRegion: loadedStore.locationRegion || "",
          isPublic: loadedStore.isPublic !== false,
          acceptsDonations: loadedStore.acceptsDonations || false,
          donationReason: loadedStore.donationReason || "",
        },
      });
    }
    setLoading(false);
  }, [profileDataQuery.data, profileDataQuery.isError, dispatchForm, setError]);

  useEffect(() => {
    const onStoreSaved = (event: Event) => {
      const saved = (event as CustomEvent<StoreProfile | null>).detail;
      if (!saved) return;
      const areasOnly = (event as { areasOnly?: boolean }).areasOnly === true;
      updateProfileCache(saved, { areasOnly });
      const areaSlugs = savedAreaSlugs(saved);
      setStore(saved);
      setSavedAreaSlugs(areaSlugs);
      setShareToken(saved.shareToken || null);
      dispatchForm(
        areasOnly
          ? { type: "areas-saved", areaSlugs }
          : { type: "store-saved", store: saved, areaSlugs },
      );
    };
    window.addEventListener(STORE_SAVED_EVENT, onStoreSaved);
    return () => window.removeEventListener(STORE_SAVED_EVENT, onStoreSaved);
  }, [updateProfileCache, dispatchForm]);

  useEffect(() => {
    let cancelled = false;
    if (!locationCountry) {
      setLocationStates([]);
      return undefined;
    }
    loadDeliveryLocations(locationCountry)
      .then((data) => {
        if (!cancelled) {
          setLocationStates(
            data.states.filter((state) => state.cities?.length),
          );
        }
      })
      .catch(() => {
        if (!cancelled) setLocationStates([]);
      });
    return () => {
      cancelled = true;
    };
  }, [locationCountry]);

  return {
    areas,
    locationStates,
    store,
    setStore,
    savedAreaSlugs: savedAreaSlugsState,
    setSavedAreaSlugs,
    products,
    shareToken,
    setShareToken,
    loading,
    updateProfileCache,
  };
}
