import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { z } from "zod/mini";
import "./Area.scss";
import CategoryCarousel from "../../components/CategoryCarousel/CategoryCarousel";
import AreaHeader from "./AreaHeader";
import AreaStoreShelf from "./AreaStoreShelf";
import AreaProductsSection from "./AreaProductsSection";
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
import { AREA_SCENES } from "./areaScenes";

// Roughly a few store cards per click.
const STORE_SCROLL_STEP = 400;
const scrollStoreShelf = (
  scrollerRef: React.RefObject<HTMLDivElement | null>,
  direction: number,
) =>
  scrollerRef.current?.scrollBy({
    left: direction * STORE_SCROLL_STEP,
    behavior: "smooth",
  });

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

// Area page: a directory of its stores plus a product feed across them
// (each card labelled with its store). Filters work like Store.jsx, scoped
// by areaSlug.
const Area = () => {
  const { slug } = useParams();
  const areaSlug = slug ?? "";

  const storeScrollerRef = useRef<HTMLDivElement>(null);

  // Local stores only show to buyers in their country; global stores to any
  // served country. undefined until detected, and the store fetch waits so
  // it only runs once.
  const buyerCountry = useBuyerCountry();

  // null = no cap; nothing is sent to the products endpoint until a
  // merchant-facing price filter is selected.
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
    retry: false,
  });

  const productParams = {
    areaSlug,
    buyerCountry,
    ...getAreaCategoryFilter(visibleCategories, activeCategoryId),
    ...(selectedSubCats.length > 0 && {
      subCategoryIds: selectedSubCats.join(","),
    }),
    // null means no cap; 0 is a real cap ("Up to $0").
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
    enabled: buyerCountry !== undefined,
    // A new filter keeps this area's products on screen, dimmed, instead of
    // flashing back to skeletons.
    placeholderData: keepFilteredResults(productParams, [
      "areaSlug",
      "buyerCountry",
    ]),
    retry: false,
  });
  const productsUpdating = productsQuery.isPlaceholderData;
  const subCategories = subCategoriesQuery.data;
  const products = productsQuery.data?.pages.flat();
  const productsLoading = productsQuery.isPending;
  const productsError = productsQuery.isError && !products;

  return (
    <div className="areaPage">
      {/* Until the areas load the title is the slug in words, so the heading
          doesn't change shape ("books-and-comics") when the name arrives. */}
      <AreaHeader name={area?.name || areaSlug.replace(/-/g, " ")} />

      <div
        className="areaHero"
        style={
          AREA_SCENES[areaSlug as keyof typeof AREA_SCENES] as unknown as
            React.CSSProperties | undefined
        }
      >
        <AreaStoreShelf
          buyerCountry={buyerCountry}
          storesQuery={storesQuery}
          stores={stores}
          storeScrollerRef={storeScrollerRef}
          onScrollStores={(direction) =>
            scrollStoreShelf(storeScrollerRef, direction)
          }
        />
      </div>

      <CategoryCarousel
        variant="area"
        categories={visibleCategories}
        loading={categoriesQuery.data === undefined && !categoriesQuery.isError}
        activeId={activeCategoryId}
        onSelect={setActiveCategoryId}
        onAddCategory={() => undefined}
      />

      <AreaProductsSection
        visibleCategories={visibleCategories}
        activeCategoryId={activeCategoryId}
        setActiveCategoryId={setActiveCategoryId}
        subCategories={subCategories}
        selectedSubCats={selectedSubCats}
        setSelectedSubCats={setSelectedSubCats}
        maxPrice={maxPrice}
        setMaxPrice={setMaxPrice}
        sort={sort}
        setSort={setSort}
        productsError={productsError}
        productsQuery={productsQuery}
        productsLoading={productsLoading}
        products={products}
        productsUpdating={productsUpdating}
        storeNameByTenant={storeNameByTenant}
        showApparelSizePicker={areaSlug === "fashion"}
      />
    </div>
  );
};

export default Area;
