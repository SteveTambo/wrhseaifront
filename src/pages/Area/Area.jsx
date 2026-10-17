// @ts-nocheck
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import Skeleton, { SkeletonTheme } from "react-loading-skeleton";
import WestOutlinedIcon from "@mui/icons-material/WestOutlined";
import EastOutlinedIcon from "@mui/icons-material/EastOutlined";
import "./Area.scss";
import Card from "../../components/Card/Card";
import CardSkeleton from "../../components/Card/CardSkeleton";
import ErrorState from "../../components/ErrorState/ErrorState";
import CategoryCarousel from "../../components/CategoryCarousel/CategoryCarousel";
import CatalogFilters from "../../components/CatalogFilters/CatalogFilters";
import {
  fetchAreas,
  fetchCatalog,
  fetchProducts,
  fetchStores,
} from "../../api/marketplaceApi";
import { cachedCountry, detectCountry } from "../../lib/detectCountry";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";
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
const scrollStoreShelf = (scrollerRef, direction) =>
  scrollerRef.current?.scrollBy({
    left: direction * STORE_SCROLL_STEP,
    behavior: "smooth",
  });

const areaStoreCardClassName = (hasLogo) =>
  hasLogo ? "areaStoreCard" : "areaStoreCard areaStoreCard--no-logo";

const getStoreInitials = (name) => {
  const words = String(name || "")
    .trim()
    .split(/\s+/);
  const initials = [];
  let nameParts = 0;

  for (const word of words) {
    if (word === "&" && nameParts > 0 && nameParts < 2) {
      initials.push("&");
      continue;
    }
    if (!/[a-z0-9]/i.test(word)) continue;
    initials.push(word[0]);
    nameParts += 1;
    if (nameParts === 2) break;
  }

  return initials.join("").toUpperCase();
};

const AreaProductCards = ({ products, storeNameByTenant }) =>
  products?.map((item, index) => (
    <Card
      item={item}
      storeName={storeNameByTenant[item.tenantSlug]}
      key={item.id}
      priority={index < 2}
    />
  ));

// Area page: a directory of its stores plus a product feed across them
// (each card labelled with its store). Filters work like Store.jsx, scoped
// by areaSlug.
const Area = () => {
  const { slug } = useParams();

  const storeScrollerRef = useRef(null);

  // Local stores only show to buyers in their country; global stores to any
  // served country. undefined until detected, and the store fetch waits so
  // it only runs once.
  const [buyerCountry, setBuyerCountry] = useState(() =>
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

  // null = no cap; nothing is sent to the products endpoint until a
  // merchant-facing price filter is selected.
  const [maxPrice, setMaxPrice] = useState(null);
  const [sort, setSort] = useState("asc");
  const {
    activeCategoryId,
    setActiveCategoryId,
    selectedSubCats,
    setSelectedSubCats,
  } = useAreaCategorySelection(slug);

  const scrollStores = (direction) =>
    scrollStoreShelf(storeScrollerRef, direction);

  const { data: areas = [] } = useQuery({
    queryKey: ["areas"],
    queryFn: fetchAreas,
    staleTime: 5 * 60 * 1000,
  });
  const area = areas.find((candidate) => candidate.slug === slug) || null;

  useDocumentMeta({
    title: area?.name,
    description: area?.name
      ? `Browse ${area.name} storefronts on WRHSE. Pay in USDC (or $HBX) straight from your own Solana wallet.`
      : undefined,
    path: `/area/${slug}`,
  });

  const storesQuery = useQuery({
    queryKey: ["stores", { areaSlug: slug, buyerCountry }],
    queryFn: () => fetchStores({ areaSlug: slug, buyerCountry }),
    enabled: buyerCountry !== undefined,
    retry: false,
  });
  const stores = useMemo(() => storesQuery.data || [], [storesQuery.data]);

  const storeNameByTenant = useMemo(() => {
    const map = {};
    (stores || []).forEach((s) => {
      map[s.tenantSlug] = s.name;
    });
    return map;
  }, [stores]);

  const categoriesQuery = useQuery({
    queryKey: ["categories", { areaSlug: slug }],
    queryFn: () =>
      fetchCatalog("/categories", { areaSlug: slug, sort: "title:asc" }),
    retry: false,
  });
  const visibleCategories = groupStoreCategories(categoriesQuery.data);
  const subCategoriesQuery = useQuery({
    queryKey: ["subCategories", { areaSlug: slug }],
    queryFn: () =>
      fetchCatalog("/sub-categories", { areaSlug: slug, sort: "title:asc" }),
    retry: false,
  });

  const productParams = {
    areaSlug: slug,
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
    initialPageParam: null,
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
      <div className="areaPageHeader">
        <h1 className="areaPageTitle">{area?.name || slug}</h1>
        <div className="areaPoweredBy">
          <span className="areaPoweredByLabel">Powered by</span>
          <img
            src="/img/newivanalogo.png"
            alt="ivana"
            width={103}
            height={34}
            decoding="async"
          />
        </div>
      </div>

      <div className="areaHero" style={AREA_SCENES[slug]}>
        <section className="areaStores">
          <div className="areaSectionHead">
            {stores?.length > 4 && (
              <div className="areaStoreNav">
                <button
                  type="button"
                  aria-label="Scroll stores left"
                  onClick={() => scrollStores(-1)}
                >
                  <WestOutlinedIcon fontSize="inherit" />
                </button>
                <button
                  type="button"
                  aria-label="Scroll stores right"
                  onClick={() => scrollStores(1)}
                >
                  <EastOutlinedIcon fontSize="inherit" />
                </button>
              </div>
            )}
          </div>
          {buyerCountry === undefined || storesQuery.isPending ? (
            // Darker skeleton to suit the dark hero.
            <SkeletonTheme baseColor="#2a1414" highlightColor="#3a1c1c">
              <div className="areaShelf">
                <div className="areaShelfLedge" aria-hidden="true" />
                <div className="areaStoreScroller">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div className="areaStoreCard" key={i}>
                      <Skeleton circle width={88} height={88} />
                      <span className="areaStoreCardName">
                        <Skeleton width={70} height={12} />
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </SkeletonTheme>
          ) : stores.length === 0 ? (
            <p className="areaEmpty">No stores here yet. Check back soon.</p>
          ) : (
            <div className="areaShelf">
              <div className="areaShelfLedge" aria-hidden="true" />
              <div className="areaStoreScroller" ref={storeScrollerRef}>
                {stores.map((store) => (
                  <Link
                    className={areaStoreCardClassName(store.logoUrl)}
                    to={`/store/${store.tenantSlug}`}
                    title={store.name}
                    key={store.id}
                    viewTransition
                  >
                    {store.logoUrl ? (
                      <img
                        src={cloudinaryUrl(store.logoUrl, 176)}
                        alt=""
                        loading="lazy"
                        width={88}
                        height={88}
                      />
                    ) : (
                      <div className="areaStoreCardPlaceholder">
                        {getStoreInitials(store.name)}
                      </div>
                    )}
                    <span className="areaStoreCardName">
                      <span>{store.name}</span>
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      <CategoryCarousel
        variant="area"
        categories={visibleCategories}
        loading={categoriesQuery.data === undefined && !categoriesQuery.isError}
        activeId={activeCategoryId}
        onSelect={setActiveCategoryId}
      />

      <section className="areaProducts">
        <div className="areaProductsBody">
          <div className="left">
            <CatalogFilters
              categories={visibleCategories}
              activeCategoryId={activeCategoryId}
              setActiveCategoryId={setActiveCategoryId}
              subCategories={subCategories}
              selectedSubCats={selectedSubCats}
              setSelectedSubCats={setSelectedSubCats}
              maxPrice={maxPrice}
              setMaxPrice={setMaxPrice}
              sort={sort}
              setSort={setSort}
            />
          </div>

          <div className="right">
            <h2>Products</h2>
            {productsError ? (
              <ErrorState compact message="Please try again in a moment.">
                <button type="button" onClick={() => productsQuery.refetch()}>
                  Try again
                </button>
              </ErrorState>
            ) : productsLoading ? (
              <div className="areaProductGrid">
                {Array.from({ length: 4 }).map((_, i) => (
                  <CardSkeleton key={i} />
                ))}
              </div>
            ) : products?.length === 0 ? (
              <p className="areaEmpty">No products match those filters.</p>
            ) : (
              <>
                <div
                  className={`areaProductGrid${productsUpdating ? " areaProductGridUpdating" : ""}`}
                  aria-busy={productsUpdating}
                >
                  <AreaProductCards
                    products={products}
                    storeNameByTenant={storeNameByTenant}
                  />
                </div>
                {!productsUpdating &&
                  (productsQuery.hasNextPage ||
                    productsQuery.isFetchNextPageError) && (
                    <button
                      type="button"
                      className="areaProductLoadMore"
                      onClick={() => productsQuery.fetchNextPage()}
                      disabled={productsQuery.isFetchingNextPage}
                    >
                      {productsQuery.isFetchingNextPage
                        ? "Loading…"
                        : productsQuery.isFetchNextPageError
                          ? "Couldn't load more. Try again"
                          : "Load more products"}
                    </button>
                  )}
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};

export default Area;
