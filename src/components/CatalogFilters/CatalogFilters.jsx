// @ts-nocheck
import React, { useEffect, useState } from "react";
import "./CatalogFilters.scss";

// Filter panel (categories, sub-categories, price, sort) for Store.jsx and
// Area.jsx. The page owns the state; categories are optional for store pages.

// A range input reports every step of a drag, and each committed price is a
// new product query. The label follows the thumb at once; the page's price
// changes once the thumb has rested this long.
export const PRICE_COMMIT_DELAY_MS = 300;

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
}) => {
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

  const toggleSubCat = (e) => {
    const { value, checked } = e.target;
    setSelectedSubCats(
      checked
        ? [...selectedSubCats, value]
        : selectedSubCats.filter((v) => v !== value),
    );
  };

  return (
    <>
      {categories?.length > 0 && (
        <div className="filterItem filterItemCategories">
          <h2>Categories</h2>
          <div className="inputItem">
            <input
              type="radio"
              id="category-all"
              name="categoryFilter"
              checked={activeCategoryId == null}
              onChange={() => setActiveCategoryId(null)}
            />
            <label htmlFor="category-all">All</label>
          </div>
          {categories.map((item) => (
            <div className="inputItem" key={item.id}>
              <input
                type="radio"
                id={`category-${item.id}`}
                name="categoryFilter"
                checked={String(activeCategoryId) === String(item.id)}
                onChange={() => setActiveCategoryId(item.id)}
              />
              <label htmlFor={`category-${item.id}`}>{item.title}</label>
            </div>
          ))}
        </div>
      )}

      {subCategories?.length > 0 && (
        <div className="filterItem filterItemSubcategories">
          <h2>Sub-categories</h2>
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
        <h2>Price</h2>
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
            aria-label="Maximum price"
          />
          <span className="priceFilterValue">
            {draftPrice === null ? "Any price" : `Up to $${draftPrice} USDC`}
          </span>
        </div>
      </div>

      <div className="filterItem filterItemSort">
        <h2>Sort by</h2>
        <div className="inputItem">
          <input
            type="radio"
            id="asc"
            value="asc"
            name="sortOrder"
            checked={sort === "asc"}
            onChange={() => setSort("asc")}
          />
          <label htmlFor="asc">Price (Lowest first)</label>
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
          <label htmlFor="desc">Price (Highest first)</label>
        </div>
      </div>
    </>
  );
};

export default CatalogFilters;
