import { useEffect, useMemo, useState } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { z } from "zod/mini";
import {
  fetchAreas,
  fetchCatalog,
  fetchProducts,
  fetchStores,
} from "../../api/marketplaceApi";
import {
  merchantCategorySchema,
  merchantSubCategorySchema,
} from "../../api/storeCatalogSchemas";
import { cachedCountry, detectCountry } from "../../lib/detectCountry";
import useDocumentMeta from "../../hooks/useDocumentMeta";
import { keepFilteredResults } from "../../lib/keepFilteredResults";
import { groupStoreCategories } from "../../lib/storeCategories";
import {
  getAreaCategoryFilter,
  useAreaCategorySelection,
} from "./areaCategoryFilters";

function useBuyerCountry() {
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

  return buyerCountry;
}

/** Area route: stores in this geography and cross-store product feed + filters. */
export function useAreaPageData(areaSlug: string) {
  const buyerCountry = useBuyerCountry();
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [sort, setSort] = useState<string>("asc");
  const {
    activeCategoryId,
    setActiveCategoryId,
    selectedSubCats,
    setSelectedSubCats,
  } = useAreaCategorySelection(areaSlug);

  const { data: areas = [] } = useQuery({
    queryKey: ["areas"],
    queryFn: fetchAreas,
    staleTime: 5 * 60 * 1000,
  });
  const area = areas.find((candidate) => candidate.slug === areaSlug) || null;

  useDocumentMeta({
    title: area?.name,
    description: area?.name
      ? `Browse ${area.name} storefronts on WRHSE. Pay in USDC (or $HBX) straight from your own Solana wallet.`
      : undefined,
    path: `/area/${areaSlug}`,
  });

  const storesQuery = useQuery({
    queryKey: ["stores", { areaSlug, buyerCountry }],
    queryFn: () => fetchStores({ areaSlug, buyerCountry }),
    enabled: buyerCountry !== undefined,
    staleTime: 60_000,
    retry: false,
  });
  const stores = useMemo(() => storesQuery.data || [], [storesQuery.data]);

  const storeNameByTenant = useMemo(() => {
    const map: Record<string, string> = {};
    (stores || []).forEach((s) => {
      map[s.tenantSlug] = s.name;
    });
    return map;
  }, [stores]);

  const categoriesQuery = useQuery({
    queryKey: ["categories", { areaSlug }],
    queryFn: async () =>
      z.array(merchantCategorySchema).parse(
        await fetchCatalog("/categories", {
          areaSlug,
          sort: "title:asc",
        }),
      ),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
  const visibleCategories = groupStoreCategories(categoriesQuery.data);
  const subCategoriesQuery = useQuery({
    queryKey: ["subCategories", { areaSlug }],
    queryFn: async () =>
      z.array(merchantSubCategorySchema).parse(
        await fetchCatalog("/sub-categories", {
          areaSlug,
          sort: "title:asc",
        }),
      ),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const productParams = {
    areaSlug,
    buyerCountry,
    ...getAreaCategoryFilter(visibleCategories, activeCategoryId),
    ...(selectedSubCats.length > 0 && {
      subCategoryIds: selectedSubCats.join(","),
    }),
    ...(maxPrice != null && { maxPrice }),
    sort: `price:${sort}`,
  };
  const productPageSize = 24;
  const productsQuery = useInfiniteQuery({
    queryKey: ["products", "infinite", productParams],
    queryFn: ({ pageParam }) =>
      fetchProducts({
        ...productParams,
        pageSize: productPageSize,
        ...(pageParam && { cursor: pageParam }),
      }),
    initialPageParam: null as string | number | null,
    getNextPageParam: (lastPage) =>
      lastPage.length === productPageSize ? lastPage.at(-1)?.id : undefined,
    staleTime: 60_000,
    enabled: buyerCountry !== undefined,
    placeholderData: keepFilteredResults(productParams, [
      "areaSlug",
      "buyerCountry",
    ]),
    retry: false,
  });
  const productsUpdating = productsQuery.isPlaceholderData;
  const subCategories = subCategoriesQuery.data;
  const products = useMemo(
    () => productsQuery.data?.pages.flat(),
    [productsQuery.data?.pages],
  );
  const productsLoading = productsQuery.isPending;
  const productsError = productsQuery.isError && !products;

  return {
    area,
    buyerCountry,
    maxPrice,
    setMaxPrice,
    sort,
    setSort,
    activeCategoryId,
    setActiveCategoryId,
    selectedSubCats,
    setSelectedSubCats,
    storesQuery,
    stores,
    storeNameByTenant,
    categoriesQuery,
    visibleCategories,
    subCategories,
    productsQuery,
    productsUpdating,
    products,
    productsLoading,
    productsError,
  };
}
