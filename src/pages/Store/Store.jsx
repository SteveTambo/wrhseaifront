import React, { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { useSelector } from "react-redux";
import FlagOutlinedIcon from "@mui/icons-material/FlagOutlined";
import MailOutlineIcon from "@mui/icons-material/MailOutline";
import WestOutlinedIcon from "@mui/icons-material/WestOutlined";
import EastOutlinedIcon from "@mui/icons-material/EastOutlined";
import List from "../../components/List/List";
import useFetch from "../../hooks/useFetch";
import { fetchStore } from "../../api/marketplaceApi";
import { selectIsAuthenticated } from "../../redux/authSlice";
import ReportModal from "../../components/ReportModal/ReportModal";
import "./Store.scss";

const STORE_REPORT_REASONS = [
  "Suspected scam",
  "Counterfeit or prohibited items",
  "Misleading store info",
  "Inappropriate content",
];

// Same tile language as the homepage's AreaTiles (image + bottom label,
// hover zoom), but as an actual carousel strip — arrow buttons + a
// horizontally-scrolling track, same idiom as Area.jsx's store scroller
// — rather than a wrapping grid, since this needs to stay a compact strip
// above the product list instead of taking over the page. Tiles are
// buttons that toggle the active filter, not links that navigate away.
// "All" is always first so a buyer can clear the filter without having
// to remember to click the currently-active tile again.
const CATEGORY_SCROLL_STEP = 340;
// A slider range wide enough for realistic streetwear pricing without
// needing a per-store "what's your most expensive item" round trip —
// dragging to the top end means "no cap" (maxPrice stays null, so
// List.jsx's `...(maxPrice && { maxPrice })` omits the param entirely),
// not literally "$1000 or less".
const PRICE_CAP = 1000;

const CategoryCarousel = ({ categories, activeId, onSelect }) => {
  const scrollerRef = useRef(null);

  if (!categories || categories.length === 0) return null;

  const scroll = (direction) => {
    scrollerRef.current?.scrollBy({ left: direction * CATEGORY_SCROLL_STEP, behavior: "smooth" });
  };

  return (
    <div className="storeCategoryCarousel">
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

      <div className="storeCategoryTiles" ref={scrollerRef}>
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

// A single store's own page within the shared marketplace — the "walk
// into this store" step of the mall analogy. Category/sub-category
// filtering here is entirely in-page state (same idiom List.jsx already
// used for maxPrice/sort), not separate routes: a buyer picks a category
// tile (single-select, like a tab) or a sub-category chip (multi-select)
// rather than navigating between category pages.
const Store = () => {
  const { tenantSlug } = useParams();

  const [store, setStore] = useState(null);
  const [storeError, setStoreError] = useState(false);
  // null = no cap (nothing sent to List.jsx's maxPrice param) — was
  // previously a large fixed number (100000) with no UI control at all,
  // silently sent on every request as a de facto "unlimited" stand-in.
  const [maxPrice, setMaxPrice] = useState(null);
  const [sort, setSort] = useState("asc");
  // Category is single-select (tiles read as tabs — "All" or exactly one
  // category), unlike sub-categories below, which stay multi-select
  // checkboxes since there's no tile UI replacing those.
  const [activeCategoryId, setActiveCategoryId] = useState(null);
  const [selectedSubCats, setSelectedSubCats] = useState([]);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showContact, setShowContact] = useState(false);

  const isAuthenticated = useSelector(selectIsAuthenticated);

  useEffect(() => {
    setStore(null);
    setStoreError(false);
    fetchStore(tenantSlug)
      .then(setStore)
      .catch(() => setStoreError(true));
  }, [tenantSlug]);

  const { data: categories } = useFetch("/categories", { tenantSlug, sort: "title:asc" });
  const { data: subCategories } = useFetch("/sub-categories", { tenantSlug, sort: "title:asc" });

  const toggle = (setter, list) => (e) => {
    const { value, checked } = e.target;
    setter(checked ? [...list, value] : list.filter((v) => v !== value));
  };

  if (storeError) {
    return <div className="storePage storeNotFound">This store couldn't be found.</div>;
  }

  return (
    <div className="storePage">
      <div className="storeBanner" style={store?.bannerUrl ? { backgroundImage: `url(${store.bannerUrl})` } : undefined}>
        <div className="storeBannerContent">
          {store?.logoUrl && <img className="storeLogo" src={store.logoUrl} alt="" />}
          <div>
            <h1>{store?.name || "…"}</h1>
            {store?.description && <p>{store.description}</p>}
            {store?.user?.email && (
              showContact ? (
                <a className="storeContact" href={`mailto:${store.user.email}`}>
                  <MailOutlineIcon fontSize="inherit" /> {store.user.email}
                </a>
              ) : (
                <button
                  type="button"
                  className="storeContact storeContactTrigger"
                  onClick={() => setShowContact(true)}
                >
                  <MailOutlineIcon fontSize="inherit" /> View contact details
                </button>
              )
            )}
          </div>
          {isAuthenticated && store?.id && (
            <button
              type="button"
              className="reportTrigger"
              onClick={() => setShowReportModal(true)}
            >
              <FlagOutlinedIcon fontSize="inherit" /> Report
            </button>
          )}
        </div>
      </div>

      {store?.id && (
        <ReportModal
          open={showReportModal}
          onClose={() => setShowReportModal(false)}
          targetType="STORE"
          targetId={store.id}
          title="Report Store"
          reasons={STORE_REPORT_REASONS}
        />
      )}

      <CategoryCarousel
        categories={categories}
        activeId={activeCategoryId}
        onSelect={setActiveCategoryId}
      />

      <div className="storeBody">
        <div className="left">
          {subCategories?.length > 0 && (
            <div className="filterItem">
              <h2>Sub-categories</h2>
              {subCategories.map((item) => (
                <div className="inputItem" key={item.id}>
                  <input
                    type="checkbox"
                    id={`subcat-${item.id}`}
                    value={item.id}
                    onChange={toggle(setSelectedSubCats, selectedSubCats)}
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
                max={PRICE_CAP}
                step={10}
                value={maxPrice ?? PRICE_CAP}
                onChange={(e) => {
                  const value = Number(e.target.value);
                  setMaxPrice(value >= PRICE_CAP ? null : value);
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
        </div>

        <div className="right">
          <List
            tenantSlug={tenantSlug}
            categories={activeCategoryId !== null ? [activeCategoryId] : []}
            subCats={selectedSubCats}
            maxPrice={maxPrice}
            sort={sort}
          />
        </div>
      </div>
    </div>
  );
};

export default Store;
