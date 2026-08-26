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

const CategoryCarousel = ({ categories, activeId, onSelect }) => {
  const scrollerRef = useRef(null);

  if (!categories || categories.length === 0) return null;

  const scroll = (direction) => {
    scrollerRef.current?.scrollBy({ left: direction * CATEGORY_SCROLL_STEP, behavior: "smooth" });
  };

  return (
    <div className="categoryCarousel">
      {categories.length > 3 && (
        <button
          type="button"
          className="categoryCarouselNav categoryCarouselNav--prev"
          aria-label="Scroll categories left"
          onClick={() => scroll(-1)}
        >
          <WestOutlinedIcon fontSize="inherit" />
        </button>
      )}

      <div className="categoryCarouselTiles" ref={scrollerRef}>
        <button
          type="button"
          className={`categoryTile categoryTile--all ${activeId === null ? "categoryTile--active" : ""}`}
          onClick={() => onSelect(null)}
        >
          <span className="categoryTileLabel">All</span>
        </button>
        {categories.map((item) => (
          <button
            type="button"
            key={item.id}
            className={`categoryTile ${activeId === item.id ? "categoryTile--active" : ""}`}
            onClick={() => onSelect(activeId === item.id ? null : item.id)}
          >
            {item.img ? (
              <img src={item.img} alt="" />
            ) : (
              <span className="categoryTilePlaceholder">{item.title?.[0]}</span>
            )}
            <span className="categoryTileLabel">{item.title}</span>
          </button>
        ))}
      </div>

      {categories.length > 3 && (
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
  );
};

export default CategoryCarousel;
