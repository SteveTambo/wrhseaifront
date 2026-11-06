import { useCallback, useRef, type CSSProperties, type RefObject } from "react";
import { useParams } from "react-router-dom";
import "./Area.scss";
import CategoryCarousel from "../../components/CategoryCarousel/CategoryCarousel";
import AreaHeader from "./AreaHeader";
import AreaStoreShelf from "./AreaStoreShelf";
import AreaProductsSection from "./AreaProductsSection";
import { AREA_SCENES } from "./areaScenes";
import { useAreaPageData } from "./useAreaPageData";

// Roughly a few store cards per click.
const STORE_SCROLL_STEP = 400;
const scrollStoreShelf = (
  scrollerRef: RefObject<HTMLDivElement | null>,
  direction: number,
) =>
  scrollerRef.current?.scrollBy({
    left: direction * STORE_SCROLL_STEP,
    behavior: "smooth",
  });

const Area = () => {
  const { slug } = useParams();
  const areaSlug = slug ?? "";

  const storeScrollerRef = useRef<HTMLDivElement>(null);
  const areaStoreScrollHandler = useCallback(
    (direction: number) => scrollStoreShelf(storeScrollerRef, direction),
    [],
  );

  const {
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
  } = useAreaPageData(areaSlug);

  return (
    <div className="areaPage">
      <AreaHeader name={area?.name || areaSlug.replace(/-/g, " ")} />

      <div
        className="areaHero"
        style={
          AREA_SCENES[areaSlug as keyof typeof AREA_SCENES] as unknown as
            CSSProperties | undefined
        }
      >
        <AreaStoreShelf
          buyerCountry={buyerCountry}
          storesQuery={storesQuery}
          stores={stores}
          storeScrollerRef={storeScrollerRef}
          onScrollStores={areaStoreScrollHandler}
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
