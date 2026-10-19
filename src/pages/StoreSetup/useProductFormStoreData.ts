import { useEffect, useState } from "react";
import i18n from "../../i18n";
import "../../i18n/lazy";
import { fetchMyCategories, fetchMySubCategories } from "../../api/storeApi";
import { fetchMyStoreProfile } from "../../api/storeProfileApi";
import type {
  MerchantCategory,
  MerchantSubCategory,
} from "../../api/storeCatalogSchemas";
import type { StoreProfile } from "../../api/storeProfileApi";

const EVENTS_AREA_SLUG = "events";

interface Options {
  tenantSlug: string | undefined;
  setError: (message: string) => void;
}

export default function useProductFormStoreData({
  tenantSlug,
  setError,
}: Options) {
  const [isEventsStore, setIsEventsStore] = useState<boolean | null>(null);
  const [isPublicStore, setIsPublicStore] = useState<boolean | null>(null);
  const [storeLookupFailed, setStoreLookupFailed] = useState(false);
  const [storeAreas, setStoreAreas] = useState<
    NonNullable<StoreProfile["areas"]>
  >([]);
  const [categories, setCategories] = useState<MerchantCategory[]>([]);
  const [categoriesLoaded, setCategoriesLoaded] = useState(false);
  const [subCategories, setSubCategories] = useState<MerchantSubCategory[]>([]);

  useEffect(() => {
    Promise.all([fetchMyCategories(), fetchMySubCategories()])
      .then(([loadedCategories, loadedSubCategories]) => {
        setCategories(loadedCategories);
        setSubCategories(loadedSubCategories);
        setCategoriesLoaded(true);
      })
      .catch((error) =>
        setError(
          error?.response?.data?.message ||
            i18n.t("merchant.useProductFormStoreData.couldNotLoadCategories"),
        ),
      );
  }, [tenantSlug, setError]);

  useEffect(() => {
    fetchMyStoreProfile()
      .then((store) => {
        const areas = store?.areas ?? (store?.area ? [store.area] : []);
        setStoreAreas(areas);
        setIsEventsStore(areas.some((area) => area.slug === EVENTS_AREA_SLUG));
        setIsPublicStore(store?.isPublic === true);
      })
      .catch(() => {
        setStoreLookupFailed(true);
        setIsEventsStore(false);
      });
  }, []);

  return {
    isEventsStore,
    isPublicStore,
    storeLookupFailed,
    storeAreas,
    categories,
    categoriesLoaded,
    subCategories,
  };
}
