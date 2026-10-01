// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React from "react";
import "./CatalogFilters.scss";

// Filter panel (sub-categories, price, sort) for Store.jsx and Area.jsx.
// Fully controlled: the page owns the state.
const CatalogFilters = ({
  subCategories,
  selectedSubCats,
  setSelectedSubCats,
  maxPrice,
  setMaxPrice,
  priceCap = 1000,
  sort,
  setSort,
}) => {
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
      {subCategories?.length > 0 && (
        <div className="filterItem">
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

      <div className="filterItem">
        <h2>Price</h2>
        <div className="priceFilter">
          <input
            type="range"
            className="priceFilterSlider"
            min={0}
            max={priceCap}
            step={10}
            value={maxPrice ?? priceCap}
            onChange={(e) => {
              const value = Number(e.target.value);
              setMaxPrice(value >= priceCap ? null : value);
            }}
            aria-label="Maximum price"
          />
          <span className="priceFilterValue">
            {maxPrice === null ? "Any price" : `Up to $${maxPrice} USDC`}
          </span>
        </div>
      </div>

      <div className="filterItem">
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
