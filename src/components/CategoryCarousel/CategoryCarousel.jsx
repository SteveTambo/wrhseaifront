// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React, { useRef } from "react";
import WestOutlinedIcon from "@mui/icons-material/WestOutlined";
import EastOutlinedIcon from "@mui/icons-material/EastOutlined";
import "./CategoryCarousel.scss";

// Same tile language as the homepage's AreaTiles (image + bottom label,
// hover zoom), but as an actual carousel strip — arrow buttons + a
// horizontally-scrolling track, same idiom as Area.jsx's store scroller
// — rather than a wrapping grid, since this needs to stay a compact strip
// above a product list instead of taking over the page. Tiles are
// buttons that toggle the active filter, not links that navigate away.
// "All" is always first so a buyer can clear the filter without having
// to remember to click the currently-active tile again.
//
// Originally local to Store.jsx (one store's own categories); pulled out
// here so Area.jsx can reuse it for an area's cross-store categories
// without duplicating the carousel/tile markup.
const CATEGORY_SCROLL_STEP = 340;
const MIN_CATEGORY_SLOT_COUNT = 4;

const CategoryCarousel = ({
  categories,
  activeId,
  onSelect,
  onAddCategory,
  variant = "store",
  canAddCategory = true,
}) => {
  const scrollerRef = useRef(null);
  const visibleCategories = categories || [];
  const maxFilledSlots = Math.max(
    MIN_CATEGORY_SLOT_COUNT,
    visibleCategories.length,
  );
  const isAreaVariant = variant === "area";
  const showAddPlaceholder = !isAreaVariant && canAddCategory;
  const displayCategories = [
    ...visibleCategories,
    ...Array.from(
      { length: Math.max(0, maxFilledSlots - visibleCategories.length) },
      (_, index) => ({
        id: isAreaVariant
          ? `area-category-placeholder-${index}`
          : `add-category-placeholder-${index}`,
        title: showAddPlaceholder ? "Add Category" : "Coming Soon",
        isPlaceholder: true,
      }),
    ),
  ];

  const scroll = (direction) => {
    scrollerRef.current?.scrollBy({
      left: direction * CATEGORY_SCROLL_STEP,
      behavior: "smooth",
    });
  };

  return (
    <div
      className={`categoryCarousel ${isAreaVariant ? "categoryCarousel--area" : ""}`}
    >
      <div className="categoryCarouselTiles">
        {displayCategories.length > 3 && (
          <button
            type="button"
            className="categoryCarouselNav categoryCarouselNav--prev"
            aria-label="Scroll categories left"
            onClick={() => scroll(-1)}
          >
            <WestOutlinedIcon fontSize="inherit" />
          </button>
        )}

        <div className="categoryCarouselTrack" ref={scrollerRef}>
          <button
            type="button"
            className={`categoryTile categoryTile--all ${activeId === null ? "categoryTile--active" : ""}`}
            onClick={() => onSelect(null)}
          >
            <span className="categoryTileLabel">All</span>
          </button>
          {displayCategories.map((item) => {
            if (item.isPlaceholder) {
              const isAddPlaceholder = showAddPlaceholder;
              return (
                <button
                  type="button"
                  key={item.id}
                  className={`categoryTile categoryTile--placeholder ${
                    isAddPlaceholder
                      ? "categoryTile--placeholder-add"
                      : "categoryTile--placeholder-area"
                  }`}
                  onClick={isAddPlaceholder ? onAddCategory : undefined}
                  disabled={!isAddPlaceholder}
                  aria-label={item.title}
                >
                  <span
                    className={`categoryTilePlaceholder ${
                      isAddPlaceholder
                        ? "categoryTilePlaceholder--add"
                        : "categoryTilePlaceholder--coming-soon"
                    }`}
                    aria-hidden="true"
                  >
                    {isAddPlaceholder ? "+" : "Coming Soon"}
                  </span>
                  {!isAreaVariant && (
                    <span className="categoryTileLabel">{item.title}</span>
                  )}
                </button>
              );
            }

            return (
              <button
                type="button"
                key={item.id}
                className={`categoryTile ${activeId === item.id ? "categoryTile--active" : ""}`}
                onClick={() => onSelect(activeId === item.id ? null : item.id)}
              >
                {item.img ? (
                  <img src={item.img} alt="" />
                ) : (
                  <span className="categoryTilePlaceholder">
                    {item.title?.[0]}
                  </span>
                )}
                <span className="categoryTileLabel">{item.title}</span>
              </button>
            );
          })}
        </div>
        {displayCategories.length > 3 && (
          <button
            type="button"
            className="categoryCarouselNav categoryCarouselNav--next"
            aria-label="Scroll categories right"
            onClick={() => scroll(1)}
          >
            <EastOutlinedIcon fontSize="inherit" />
          </button>
        )}
      </div>
    </div>
  );
};

export default CategoryCarousel;
