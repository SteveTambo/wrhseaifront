import { useEffect, useMemo, useRef, memo } from "react";
import { useTranslation } from "../../i18n";
import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import useAfterHydration from "../../hooks/useAfterHydration";
import "./List.scss";
import Card from "../Card/Card";
import CardSkeleton from "../Card/CardSkeleton";
import ErrorState from "../ErrorState/ErrorState";
import { fetchProducts, parseProducts } from "../../api/marketplaceApi";
import type { Product } from "../../api/marketplaceApi";
import { keepFilteredResults } from "../../lib/keepFilteredResults";

declare global {
  interface Window {
    __WRHSE_EARLY_STORE_PRODUCTS__?: {
      tenantSlug: string;
      data: unknown;
      at: number;
    };
  }
}

// Scope with either tenantSlug (one store) or areaSlug (an area), not
// both. categories/subCats are selected ids, matched with OR; omit for no
// filter.
interface ListProps {
  tenantSlug?: string;
  shareToken?: string;
  areaSlug?: string;
  categories?: Array<string | number>;
  subCats?: Array<string | number>;
  maxPrice?: number | null;
  sort?: string | null;
}

const ListProductCards = memo(function ListProductCards({
  data,
  shareToken,
}: {
  data: Product[] | undefined;
  shareToken?: string;
}) {
  return (
    <>
      {data?.map((item, index) => (
        <Card
          item={item}
          shareToken={shareToken}
          key={item.id}
          priority={index < 2}
          quickAdd
        />
      ))}
    </>
  );
});

const ListFreshnessStatus = ({
  refreshFailed,
  refreshing,
  onRetry,
}: {
  refreshFailed: boolean;
  refreshing: boolean;
  onRetry: () => void;
}) => {
  const { t } = useTranslation();
  if (refreshFailed) {
    return (
      <div className="listFreshnessNotice">
        <span role="status">{t("list.refreshFailed")}</span>
        <button type="button" onClick={onRetry}>
          {t("list.tryAgain")}
        </button>
      </div>
    );
  }
  if (refreshing) {
    return (
      <p className="listRefreshing" role="status">
        {t("list.refreshing")}
      </p>
    );
  }
  return null;
};

const List = ({
  tenantSlug,
  shareToken,
  areaSlug,
  categories = [],
  subCats = [],
  maxPrice,
  sort,
}: ListProps) => {
  const { t } = useTranslation();
  const pageSize = 24;
  const productParams = {
    ...(tenantSlug && { tenantSlug }),
    ...(shareToken && { shareToken }),
    ...(areaSlug && { areaSlug }),
    ...(categories.length > 0 && { categoryIds: categories.join(",") }),
    ...(subCats.length > 0 && { subCategoryIds: subCats.join(",") }),
    // null means no cap; 0 is a real cap ("Up to $0").
    ...(maxPrice != null && { maxPrice }),
    ...(sort && { sort: `price:${sort}` }),
  };
  const earlyProducts =
    tenantSlug &&
    !shareToken &&
    !areaSlug &&
    categories.length === 0 &&
    subCats.length === 0 &&
    maxPrice == null &&
    sort === "asc" &&
    typeof window !== "undefined" &&
    window.__WRHSE_EARLY_STORE_PRODUCTS__?.tenantSlug === tenantSlug &&
    Date.now() - window.__WRHSE_EARLY_STORE_PRODUCTS__.at < 30_000
      ? window.__WRHSE_EARLY_STORE_PRODUCTS__
      : undefined;
  const earlyProductsData = earlyProducts?.data;
  const initialPage = useMemo(() => {
    if (!earlyProducts) return undefined;
    try {
      return parseProducts(earlyProductsData);
    } catch {
      return undefined;
    }
  }, [earlyProducts, earlyProductsData]);
  // The server rendered skeletons, so the first browser render may not use a
  // prefetch that arrived before hydration; it is put in the cache right
  // after instead (see useProductListingQueries).
  const afterHydration = useAfterHydration();
  const awaitingEarly = Boolean(initialPage) && !afterHydration;
  const queryClient = useQueryClient();
  const productsKey = ["products", "infinite", productParams];
  const earlyAt = earlyProducts?.at;
  // The key is rebuilt every render; the effect reads the latest one and
  // re-runs on its serialized form.
  const productsKeyRef = useRef(productsKey);
  productsKeyRef.current = productsKey;
  const productsKeyHash = JSON.stringify(productsKey);
  useEffect(() => {
    if (!afterHydration || !initialPage || earlyAt === undefined) return;
    if (queryClient.getQueryData(productsKeyRef.current) !== undefined) return;
    queryClient.setQueryData(
      productsKeyRef.current,
      { pages: [initialPage], pageParams: [null] },
      { updatedAt: earlyAt },
    );
  }, [afterHydration, initialPage, earlyAt, productsKeyHash, queryClient]);
  const productsQuery = useInfiniteQuery({
    queryKey: productsKey,
    enabled: !awaitingEarly,
    queryFn: ({ pageParam }) =>
      fetchProducts({
        ...productParams,
        pageSize,
        ...(pageParam && { cursor: pageParam }),
      }),
    initialPageParam: null as string | number | null,
    initialData:
      afterHydration && initialPage
        ? { pages: [initialPage], pageParams: [null] }
        : undefined,
    initialDataUpdatedAt: initialPage ? earlyProducts?.at : undefined,
    staleTime: earlyProducts ? 5_000 : 60_000,
    getNextPageParam: (lastPage) =>
      lastPage.length === pageSize ? lastPage.at(-1)?.id : undefined,
    // A new filter keeps the current products on screen, dimmed, instead of
    // flashing back to skeletons.
    placeholderData: keepFilteredResults(productParams, [
      "tenantSlug",
      "shareToken",
      "areaSlug",
    ]),
    retry: false,
  });
  const data = useMemo(
    () => productsQuery.data?.pages.flat(),
    [productsQuery.data?.pages],
  );
  const loading = productsQuery.isPending;
  const error = productsQuery.isError && !data;
  const updating = productsQuery.isPlaceholderData;
  const refreshing =
    productsQuery.isRefetching &&
    !productsQuery.isFetchingNextPage &&
    Boolean(data?.length);
  const refreshFailed = productsQuery.isRefetchError && Boolean(data?.length);

  return (
    <>
      {loading && !data ? (
        <span className="srOnly" role="status">
          {t("list.loading")}
        </span>
      ) : null}
      <ListFreshnessStatus
        refreshFailed={refreshFailed}
        refreshing={refreshing}
        onRetry={() => productsQuery.refetch()}
      />
      <div
        className={`list${updating ? " listUpdating" : ""}`}
        aria-busy={loading || updating || refreshing}
      >
        {error ? (
          <ErrorState compact message={t("list.tryAgainLater")}>
            <button type="button" onClick={() => productsQuery.refetch()}>
              {t("list.tryAgain")}
            </button>
          </ErrorState>
        ) : loading ? (
          Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} />)
        ) : data?.length === 0 ? (
          <p role="status">{t("list.noMatch")}</p>
        ) : (
          <>
            <ListProductCards data={data} shareToken={shareToken} />
            {!updating &&
              (productsQuery.hasNextPage ||
                productsQuery.isFetchNextPageError) && (
                <button
                  type="button"
                  className="listLoadMore"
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
    </>
  );
};

export default List;
