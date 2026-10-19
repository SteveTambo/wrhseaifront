import { useMemo } from "react";
import { useTranslation } from "../../i18n";
import { useInfiniteQuery } from "@tanstack/react-query";
import "./List.scss";
import Card from "../Card/Card";
import CardSkeleton from "../Card/CardSkeleton";
import ErrorState from "../ErrorState/ErrorState";
import { fetchProducts } from "../../api/marketplaceApi";
import { keepFilteredResults } from "../../lib/keepFilteredResults";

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
  const productsQuery = useInfiniteQuery({
    queryKey: ["products", "infinite", productParams],
    queryFn: ({ pageParam }) =>
      fetchProducts({
        ...productParams,
        pageSize,
        ...(pageParam && { cursor: pageParam }),
      }),
    initialPageParam: null as string | number | null,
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
    [productsQuery.data],
  );
  const loading = productsQuery.isPending;
  const error = productsQuery.isError && !data;
  const updating = productsQuery.isPlaceholderData;

  return (
    <div
      className={`list${updating ? " listUpdating" : ""}`}
      aria-busy={updating}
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
        <p>{t("list.noMatch")}</p>
      ) : (
        <>
          {data?.map((item, index) => (
            <Card
              item={item}
              shareToken={shareToken}
              key={item.id}
              priority={index < 2}
            />
          ))}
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
  );
};

export default List;
