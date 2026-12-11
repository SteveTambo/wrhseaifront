import React, { memo } from "react";
import Card from "../../components/Card/Card";
import CardSkeleton from "../../components/Card/CardSkeleton";
import ErrorState from "../../components/ErrorState/ErrorState";
import CatalogFilters from "../../components/CatalogFilters/CatalogFilters";
import type { Product } from "../../api/marketplaceApi";
import type {
  MerchantCategory,
  MerchantSubCategory,
} from "../../api/storeCatalogSchemas";
import { useTranslation } from "../../i18n";

type ProductWithTenant = Product & { tenantSlug?: string };

interface AreaProductsSectionProps {
  visibleCategories: MerchantCategory[];
  activeCategoryId: string | number | null;
  setActiveCategoryId: (categoryId: string | number | null) => void;
  subCategories: MerchantSubCategory[] | undefined;
  selectedSubCats: string[];
  setSelectedSubCats: (ids: string[]) => void;
  maxPrice: number | null;
  setMaxPrice: (price: number | null) => void;
  sort: string;
  setSort: (sort: string) => void;
  productsError: boolean;
  productsQuery: {
    refetch: () => unknown;
    hasNextPage: boolean | undefined;
    isFetchNextPageError: boolean;
    isFetchingNextPage: boolean;
    fetchNextPage: () => unknown;
  };
  productsLoading: boolean;
  products: ProductWithTenant[] | undefined;
  productsUpdating: boolean;
  storeNameByTenant: Record<string, string>;
  showApparelSizePicker: boolean;
}

const AreaProductCards = memo(function AreaProductCards({
  products,
  storeNameByTenant,
  showApparelSizePicker,
}: Pick<
  AreaProductsSectionProps,
  "products" | "storeNameByTenant" | "showApparelSizePicker"
>) {
  return products?.map((item, index) => (
    <Card
      item={item}
      storeName={
        item.tenantSlug ? storeNameByTenant[item.tenantSlug] : undefined
      }
      shareToken={undefined}
      key={item.id}
      priority={index < 2}
      quickAdd
      showApparelSizePicker={showApparelSizePicker}
    />
  ));
});

export default function AreaProductsSection({
  visibleCategories,
  activeCategoryId,
  setActiveCategoryId,
  subCategories,
  selectedSubCats,
  setSelectedSubCats,
  maxPrice,
  setMaxPrice,
  sort,
  setSort,
  productsError,
  productsQuery,
  productsLoading,
  products,
  productsUpdating,
  storeNameByTenant,
  showApparelSizePicker,
}: AreaProductsSectionProps) {
  const { t } = useTranslation();
  return (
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
          <h2>{t("catalog.products")}</h2>
          {productsError ? (
            <ErrorState compact message={t("catalog.pleaseTryAgain")}>
              <button type="button" onClick={() => productsQuery.refetch()}>
                {t("catalog.tryAgain")}
              </button>
            </ErrorState>
          ) : productsLoading ? (
            <div className="areaProductGrid">
              {Array.from({ length: 4 }).map((_, index) => (
                <CardSkeleton key={index} earlyAreaProductImage={index === 0} />
              ))}
            </div>
          ) : products?.length === 0 ? (
            <p className="areaEmpty">{t("catalog.noProductsMatch")}</p>
          ) : (
            <>
              <div
                className={`areaProductGrid${productsUpdating ? " areaProductGridUpdating" : ""}`}
                aria-busy={productsUpdating}
              >
                <AreaProductCards
                  products={products}
                  storeNameByTenant={storeNameByTenant}
                  showApparelSizePicker={showApparelSizePicker}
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
                      ? t("catalog.loading")
                      : productsQuery.isFetchNextPageError
                        ? t("catalog.loadMoreFailed")
                        : t("catalog.loadMoreProducts")}
                  </button>
                )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
