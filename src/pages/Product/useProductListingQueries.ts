import { useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import useAfterHydration from "../../hooks/useAfterHydration";
import {
  fetchAreas,
  fetchPrivateStore,
  fetchProduct,
  fetchProducts,
} from "../../api/marketplaceApi";
import type { Area, Product, Store } from "../../api/marketplaceApi";
import type { ProductViewData } from "./ProductPageView";

declare global {
  interface Window {
    __WRHSE_EARLY_PRODUCT__?: {
      id: string;
      data: ProductViewData;
      at: number;
    };
  }
}

type ProductQueryError = { response?: { status?: number } };

export function findFoodAreaId(areas: Area[]) {
  return areas.find((area) => area.slug === "food")?.id ?? null;
}

export function resolveProductAreaSlugs(
  data: ProductViewData | undefined,
  areas: Area[],
) {
  const slugs = (data?.categories ?? [])
    .map(
      (category) =>
        category.areaSlug ||
        category.area?.slug ||
        areas.find((area) => String(area.id) === String(category.areaId))?.slug,
    )
    .filter((slug): slug is string => Boolean(slug));
  const directAreaSlug = areas.find(
    (area) => String(area.id) === String(data?.areaId ?? ""),
  )?.slug;
  if (directAreaSlug && !slugs.includes(directAreaSlug)) {
    slugs.push(directAreaSlug);
  }
  return slugs;
}

export function useProductListingQueries(
  id: string | undefined,
  shareToken: string | null,
) {
  const storeQuery = useQuery({
    queryKey: [
      "store",
      shareToken ? { shareToken } : { tenantSlug: undefined },
    ],
    queryFn: () => fetchPrivateStore(shareToken!),
    enabled: Boolean(shareToken),
    retry: false,
  });
  const store = storeQuery.data as Store | null | undefined;
  const storeTenantSlug = store?.tenantSlug;
  const productParams = useMemo(
    () =>
      shareToken && storeTenantSlug
        ? { tenantSlug: storeTenantSlug, shareToken }
        : {},
    [shareToken, storeTenantSlug],
  );
  const productKey = useMemo(
    () => ["product", id, productParams],
    [id, productParams],
  );
  const earlyProduct =
    !shareToken && typeof window !== "undefined"
      ? window.__WRHSE_EARLY_PRODUCT__
      : undefined;
  const earlyData =
    earlyProduct &&
    earlyProduct.id === id &&
    Date.now() - earlyProduct.at < 30_000
      ? earlyProduct.data
      : undefined;
  // The request in public/early-catalog.js can answer before this route
  // hydrates, but the server rendered the skeleton. Hydrating straight into
  // the product would not match it, so the first render stays on the skeleton
  // (and the query waits) and the early answer goes into the cache right
  // after, still with no request for it.
  const afterHydration = useAfterHydration();
  const awaitingEarly = Boolean(earlyData) && !afterHydration;
  const initialProduct = afterHydration ? earlyData : undefined;
  const queryClient = useQueryClient();
  const earlyAt = earlyProduct?.at;
  useEffect(() => {
    if (!afterHydration || !earlyData || earlyAt === undefined) return;
    if (queryClient.getQueryData(productKey) !== undefined) return;
    queryClient.setQueryData(productKey, earlyData, { updatedAt: earlyAt });
  }, [afterHydration, earlyData, earlyAt, productKey, queryClient]);
  const productQuery = useQuery({
    queryKey: productKey,
    queryFn: async (): Promise<ProductViewData> => {
      try {
        return (await fetchProduct(id!, productParams)) as ProductViewData;
      } catch (error) {
        // A private catalog may still serve live quantity when its single-item
        // endpoint returns 404, so use that catalog as a safe read fallback.
        if (
          !shareToken ||
          (error as ProductQueryError)?.response?.status !== 404
        ) {
          throw error;
        }
        const products = (await fetchProducts(productParams)) as Product[];
        const privateProduct = products.find(
          (product) => String(product.id) === String(id),
        );
        if (!privateProduct) throw error;
        return privateProduct as ProductViewData;
      }
    },
    enabled:
      Boolean(id && (!shareToken || store?.tenantSlug)) && !awaitingEarly,
    retry: false,
    initialData: initialProduct,
    initialDataUpdatedAt: initialProduct ? earlyAt : undefined,
    staleTime: earlyData ? 5_000 : 0,
  });
  const data = productQuery.data;
  const privateStoreUnavailable =
    Boolean(shareToken) &&
    (storeQuery.isError || (storeQuery.isSuccess && !store?.tenantSlug));
  const loading = productQuery.isPending && !privateStoreUnavailable;
  const productUnavailable = productQuery.isError || privateStoreUnavailable;
  const areasQuery = useQuery<Area[]>({
    queryKey: ["areas"],
    queryFn: fetchAreas,
    staleTime: 5 * 60 * 1000,
  });
  const areas = Array.isArray(areasQuery.data) ? areasQuery.data : [];
  const foodAreaId = findFoodAreaId(areas);
  const categories = data?.categories ?? [];
  const productAreaSlugs = resolveProductAreaSlugs(data, areas);
  const areaMetadataReady =
    (Array.isArray(areasQuery.data) || areasQuery.isError) &&
    categories.every(
      (category) =>
        !category.areaId ||
        category.areaSlug ||
        category.area?.slug ||
        areas.some((area) => String(area.id) === String(category.areaId)),
    );
  const areaMetadataFailed = areasQuery.isError && !areaMetadataReady;

  return {
    store,
    productQuery,
    data,
    privateStoreUnavailable,
    loading,
    productUnavailable,
    areasQuery,
    areas,
    foodAreaId,
    productAreaSlugs,
    areaMetadataReady,
    areaMetadataFailed,
  };
}
