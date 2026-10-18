import { useEffect, useState, type ChangeEvent } from "react";
import type {
  MerchantCategory,
  MerchantSubCategory,
} from "../../api/storeCatalogSchemas";
import { useTranslation } from "../../i18n";
import "./CatalogFilters.scss";

// Filter panel (categories, sub-categories, price, sort) for Store.jsx and
// Area.jsx. The page owns the state; categories are optional for store pages.

// A range input reports every step of a drag, and each committed price is a
// new product query. The label follows the thumb at once; the page's price
// changes once the thumb has rested this long.
export const PRICE_COMMIT_DELAY_MS = 300;

interface CatalogFiltersProps {
  categories?: MerchantCategory[];
  activeCategoryId?: string | number | null;
  setActiveCategoryId?: (categoryId: string | number | null) => void;
  subCategories?: MerchantSubCategory[];
  selectedSubCats: string[];
  setSelectedSubCats: (ids: string[]) => void;
  maxPrice: number | null;
  setMaxPrice: (price: number | null) => void;
  priceCap?: number;
  sort: string;
  setSort: (sort: string) => void;
}

const CatalogFilters = ({
  categories,
  activeCategoryId,
  setActiveCategoryId,
  subCategories,
  selectedSubCats,
  setSelectedSubCats,
  maxPrice,
  setMaxPrice,
  priceCap = 1000,
  sort,
  setSort,
}: CatalogFiltersProps) => {
  const { t } = useTranslation();
  const [draftPrice, setDraftPrice] = useState(maxPrice);

  // Follow the page's price when it changes from outside (a reset).
  useEffect(() => {
    setDraftPrice(maxPrice);
  }, [maxPrice]);

  useEffect(() => {
    if (draftPrice === maxPrice) return undefined;
    const timer = setTimeout(
      () => setMaxPrice(draftPrice),
      PRICE_COMMIT_DELAY_MS,
    );
    return () => clearTimeout(timer);
  }, [draftPrice, maxPrice, setMaxPrice]);

  const toggleSubCat = (event: ChangeEvent<HTMLInputElement>) => {
    const { value, checked } = event.target;
    setSelectedSubCats(
      checked
        ? [...selectedSubCats, value]
        : selectedSubCats.filter((v) => v !== value),
    );
  };

  return (
    <>
      {categories && categories.length > 0 && (
        <div className="filterItem filterItemCategories">
          <h2>{t("catalog.categories")}</h2>
          <div className="inputItem">
            <input
              type="radio"
              id="category-all"
              name="categoryFilter"
              checked={activeCategoryId == null}
              onChange={() => setActiveCategoryId?.(null)}
            />
            <label htmlFor="category-all">{t("catalog.all")}</label>
          </div>
          {categories.map((item) => (
            <div className="inputItem" key={item.id}>
              <input
                type="radio"
                id={`category-${item.id}`}
                name="categoryFilter"
                checked={String(activeCategoryId) === String(item.id)}
                onChange={() => setActiveCategoryId?.(item.id)}
              />
              <label htmlFor={`category-${item.id}`}>{item.title}</label>
            </div>
          ))}
        </div>
      )}

      {subCategories && subCategories.length > 0 && (
        <div className="filterItem filterItemSubcategories">
          <h2>{t("catalog.subcategories")}</h2>
          {subCategories.map((item) => (
            <div className="inputItem" key={item.id}>
              <input
                type="checkbox"
                id={`subcat-${item.id}`}
                value={item.id}
                // Controlled, so clearing the selection (a new store or area)
                // also clears the boxes.
                checked={selectedSubCats.includes(String(item.id))}
                onChange={toggleSubCat}
              />
              <label htmlFor={`subcat-${item.id}`}>{item.title}</label>
            </div>
          ))}
        </div>
      )}

      <div className="filterItem filterItemPrice">
        <h2>{t("catalog.price")}</h2>
        <div className="priceFilter">
          <input
            type="range"
            className="priceFilterSlider"
            min={0}
            max={priceCap}
            step={10}
            value={draftPrice ?? priceCap}
            onChange={(e) => {
              const value = Number(e.target.value);
              setDraftPrice(value >= priceCap ? null : value);
            }}
            aria-label={t("catalog.maximumPrice")}
          />
          <span className="priceFilterValue">
            {draftPrice === null
              ? t("catalog.anyPrice")
              : t("catalog.upToPrice", { price: draftPrice })}
          </span>
        </div>
      </div>

      <div className="filterItem filterItemSort">
        <h2>{t("catalog.sortBy")}</h2>
        <div className="inputItem">
          <input
            type="radio"
            id="asc"
            value="asc"
            name="sortOrder"
            checked={sort === "asc"}
            onChange={() => setSort("asc")}
          />
          <label htmlFor="asc">{t("catalog.lowestPriceFirst")}</label>
        </div>
        <div className="inputItem">
          <input
            type="radio"
            id="desc"
            value="desc"
            name="sortOrder"
            checked={sort === "desc"}
            onChange={() => setSort("desc")}
          />
          <label htmlFor="desc">{t("catalog.highestPriceFirst")}</label>
        </div>
      </div>
    </>
  );
};

export default CatalogFilters;
