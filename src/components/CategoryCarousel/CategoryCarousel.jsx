// @ts-nocheck
import React, { useRef } from "react";
import WestOutlinedIcon from "@mui/icons-material/WestOutlined";
import EastOutlinedIcon from "@mui/icons-material/EastOutlined";
import Skeleton from "react-loading-skeleton";
import "./CategoryCarousel.scss";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";
import { generatedCategoryArtwork } from "./categoryArtwork";

// Scrolling strip of category tiles above a product list, shared by Store
// and Area. Tiles toggle a filter; "All" comes first to clear it.
const CATEGORY_SCROLL_STEP = 340;
const MIN_CATEGORY_SLOT_COUNT = 4;

const CategoryCarousel = ({
  categories,
  activeId,
  onSelect,
  onAddCategory,
  variant = "store",
  canAddCategory = true,
  // True while the categories are still being fetched, so the strip shows
  // placeholders instead of tiles that claim there are none ("Coming Soon").
  loading = false,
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

        <div
          className="categoryCarouselTrack"
          ref={scrollerRef}
          role="group"
          aria-label="Product categories"
        >
          <button
            type="button"
            className={`categoryTile categoryTile--all ${activeId === null ? "categoryTile--active" : ""}`}
            onClick={() => onSelect(null)}
          >
            <span className="categoryTileLabel">All</span>
          </button>
          {loading &&
            Array.from({ length: MIN_CATEGORY_SLOT_COUNT }).map((_, index) => (
              <span
                key={`category-skeleton-${index}`}
                className="categoryTile categoryTile--skeleton"
                aria-hidden="true"
              >
                <Skeleton width="100%" height="100%" />
              </span>
            ))}
          {!loading &&
            displayCategories.map((item, categoryPosition) => {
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
                  onClick={() =>
                    onSelect(activeId === item.id ? null : item.id)
                  }
                >
                  <img
                    src={
                      item.img
                        ? cloudinaryUrl(item.img, 320)
                        : generatedCategoryArtwork(item, categoryPosition)
                    }
                    alt=""
                    loading="lazy"
                    decoding="async"
                  />
                  {!item.img && (
                    <span className="categoryTileBrand" aria-hidden="true">
                      WRHSE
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
