import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  type Store,
  fetchCatalog,
  fetchPrivateStore,
  fetchStore,
} from "../../api/marketplaceApi";
import { fetchMyStoreProfile } from "../../api/storeProfileApi";
import { cachedCountry, detectCountry } from "../../lib/detectCountry";
import { useAccountQueryKey } from "../../lib/accountQueryScope";
import useDocumentMeta from "../../hooks/useDocumentMeta";
import { storeDescription } from "../../lib/seoText";
import useAppManifest from "../../hooks/useAppManifest";
import { storeManifestHref } from "../../lib/storeManifest";
import { groupStoreCategories } from "../../lib/storeCategories";
import {
  merchantCategorySchema,
  merchantSubCategorySchema,
} from "../../api/storeCatalogSchemas";

export interface StoreArea {
  id: string | number;
  slug: string;
  name: string;
}
export type StorePageStore = Store & {
  areaId?: string | number;
  area?: StoreArea;
  areas?: StoreArea[];
};

interface UseStorePageDataOptions {
  tenantSlug?: string;
  shareToken?: string;
  storePath: string;
  isAuthenticated: boolean;
  activeAreaSlug: string | null;
  activeCategoryId: string | number | null;
  navigate: (path: string, options?: { replace?: boolean }) => void;
}

export default function useStorePageData({
  tenantSlug,
  shareToken,
  storePath,
  isAuthenticated,
  activeAreaSlug,
  activeCategoryId,
  navigate,
}: UseStorePageDataOptions) {
  const [buyerCountry, setBuyerCountry] = useState<string | undefined>(() =>
    cachedCountry()?.toUpperCase(),
  );

  useEffect(() => {
    let cancelled = false;
    detectCountry().then((code) => {
      if (!cancelled) setBuyerCountry(code.toUpperCase());
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const storeQuery = useQuery({
    queryKey: [
      "store",
      shareToken ? { shareToken, buyerCountry } : { tenantSlug, buyerCountry },
    ],
    queryFn: () =>
      shareToken
        ? fetchPrivateStore(shareToken, { buyerCountry })
        : fetchStore(tenantSlug || "", { buyerCountry }),
    enabled: buyerCountry !== undefined,
    retry: false,
  });
  const store: StorePageStore | null | undefined = storeQuery.data;
  const storeError = storeQuery.isError;

  useEffect(() => {
    if (
      shareToken &&
      store?.isPublic === true &&
      store?.status === "APPROVED"
    ) {
      navigate(`/store/${store.tenantSlug}`, { replace: true });
    }
  }, [shareToken, store, navigate]);

  const ownStoreQuery = useQuery({
    queryKey: useAccountQueryKey(["my-store-profile-for-store-owner-check"]),
    queryFn: () => fetchMyStoreProfile({ keepSession: true }),
    enabled: Boolean(isAuthenticated && store?.tenantSlug),
    retry: false,
  });

  useDocumentMeta({
    title: store?.name,
    description: storeDescription({
      name: store?.name,
      description: store?.description || undefined,
      city: store?.locationCity,
      country: store?.locationCountry,
      areaName: (store?.area || store?.areas?.[0])?.name,
    }),
    path: storePath,
  });

  useAppManifest(
    store
      ? storeManifestHref({
          path: storePath,
          name: store.name,
          logoUrl: store.logoUrl,
        })
      : null,
  );

  const storeTenantSlug = store?.tenantSlug || tenantSlug;
  const canAddCategory =
    isAuthenticated && ownStoreQuery.data?.tenantSlug === storeTenantSlug;
  const catalogParams = {
    tenantSlug: storeTenantSlug,
    ...(shareToken ? { shareToken } : {}),
    sort: "title:asc",
  };
  const categoriesQuery = useQuery({
    queryKey: ["categories", { tenantSlug: storeTenantSlug, shareToken }],
    queryFn: () => fetchCatalog("/categories", catalogParams),
    enabled: !!storeTenantSlug,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  const subCategoriesQuery = useQuery({
    queryKey: ["subCategories", { tenantSlug: storeTenantSlug, shareToken }],
    queryFn: () => fetchCatalog("/sub-categories", catalogParams),
    enabled: !!storeTenantSlug,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  const categories = categoriesQuery.data?.flatMap((item) => {
    const parsed = merchantCategorySchema.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  });
  const subCategories = subCategoriesQuery.data?.flatMap((item) => {
    const parsed = merchantSubCategorySchema.safeParse(item);
    return parsed.success ? [parsed.data] : [];
  });
  const storeAreas: StoreArea[] = store?.areas || [];
  const hasCinemaArea = storeAreas.some((area) => area.slug === "cinema");
  const primaryArea =
    storeAreas.find((area) => Number(area.id) === Number(store?.areaId)) ||
    store?.area ||
    storeAreas[0];
  const activeStoreArea =
    storeAreas.find((area) => area.slug === activeAreaSlug) || primaryArea;
  const currentAreaSlug = activeStoreArea?.slug || "cinema";
  const scopedCategories =
    hasCinemaArea && activeStoreArea?.id != null
      ? categories?.filter(
          (category) =>
            category.areaId == null ||
            Number(category.areaId) === Number(activeStoreArea.id),
        )
      : categories;
  const visibleCategories = groupStoreCategories(scopedCategories);
  const selectedCategory = visibleCategories.find(
    (category) => String(category.id) === String(activeCategoryId),
  );

  return {
    storeQuery,
    store,
    storeError,
    storeTenantSlug,
    canAddCategory,
    categoriesQuery,
    categories,
    subCategories,
    storeAreas,
    hasCinemaArea,
    currentAreaSlug,
    visibleCategories,
    selectedCategory,
  };
}
