// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import "./List.scss";
import Card from "../Card/Card";
import CardSkeleton from "../Card/CardSkeleton";
import ErrorState from "../ErrorState/ErrorState";
import { fetchProducts } from "../../api/marketplaceApi";

// tenantSlug scopes the product feed to one store's page. categories/
// subCats are arrays of selected filter-chip ids (any-match, "OR" within
// each) — omit either to mean "no filter on that dimension." areaSlug is
// the alternative scope (a cross-store Area feed) — pass at most one of
// tenantSlug/areaSlug.
const List = ({
  tenantSlug,
  shareToken,
  areaSlug,
  categories = [],
  subCats = [],
  maxPrice,
  sort,
}) => {
  const pageSize = 24;
  const productParams = {
    ...(tenantSlug && { tenantSlug }),
    ...(shareToken && { shareToken }),
    ...(areaSlug && { areaSlug }),
    ...(categories.length > 0 && { categoryIds: categories.join(",") }),
    ...(subCats.length > 0 && { subCategoryIds: subCats.join(",") }),
    ...(maxPrice && { maxPrice }),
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
    initialPageParam: null,
    getNextPageParam: (lastPage) =>
      lastPage.length === pageSize ? lastPage.at(-1)?.id : undefined,
    retry: false,
  });
  const data = productsQuery.data?.pages.flat();
  const loading = productsQuery.isPending;
  const error = productsQuery.isError && !data;

  return (
    <div className="list">
      {error ? (
        <ErrorState compact message="Please try again in a moment." />
      ) : loading ? (
        Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} />)
      ) : data?.length === 0 ? (
        <p>No products match those filters.</p>
      ) : (
        <>
          {data?.map((item) => (
            <Card item={item} shareToken={shareToken} key={item.id} />
          ))}
          {(productsQuery.hasNextPage ||
            productsQuery.isFetchNextPageError) && (
            <button
              type="button"
              className="listLoadMore"
              onClick={() => productsQuery.fetchNextPage()}
              disabled={productsQuery.isFetchingNextPage}
            >
              {productsQuery.isFetchingNextPage
                ? "Loading…"
                : "Load more products"}
            </button>
          )}
        </>
      )}
    </div>
  );
};

export default List;
