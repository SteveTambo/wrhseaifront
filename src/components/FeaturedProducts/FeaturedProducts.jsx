// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import WestOutlinedIcon from "@mui/icons-material/WestOutlined";
import EastOutlinedIcon from "@mui/icons-material/EastOutlined";
import "./FeaturedProducts.scss";
import Card from "../Card/Card";
import CardSkeleton from "../Card/CardSkeleton";
import CardPlaceholder from "../Card/CardPlaceholder";
import ErrorState from "../ErrorState/ErrorState";
import { fetchProducts } from "../../api/marketplaceApi";
import { Link } from "react-router-dom";

// How many placeholders stand in for an empty row. Enough to fill the
// scroller at desktop width so the row doesn't look truncated.
const PLACEHOLDER_COUNT = 4;

// One homepage row of products, as a swipeable carousel.
//
// `query` is passed straight to /products, so a row is defined by whatever
// that endpoint can already filter on: `{ type: "featured" }` for the
// merchandising rows, `{ eventStage: "any" }` for events. Heading and
// blurb are props because they were hardcoded to a merchandise pitch and
// an `{type} products` heading, which read as "events products" the
// moment a third row existed.
//
// Swiping is native overflow scrolling with CSS scroll-snap rather than a
// drag handler: it gets momentum, the right rubber-banding and
// accessibility for free, and it cannot fight the page's own vertical
// scroll the way a JS drag implementation does on a touch screen. The
// arrows are the pointer-device equivalent and are hidden where there is
// nothing to scroll to.
const FeaturedProducts = ({
  title,
  description,
  query,
  className = "",
  eyebrow,
  browseHref,
  browseLabel,
}) => {
  const productsQuery = useQuery({
    queryKey: ["products", "featured", query],
    queryFn: () => fetchProducts({ ...query, pageSize: 12 }),
    retry: false,
  });
  const data = productsQuery.data;
  const loading = productsQuery.isPending;
  const error = productsQuery.isError;
  const scrollerRef = useRef(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(true);

  const syncArrows = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    // 1px of slack: scrollLeft is fractional at non-integer zoom levels
    // and on hidpi screens, so an exact comparison never reports the end.
    const max = el.scrollWidth - el.clientWidth;
    setAtStart(el.scrollLeft <= 1);
    setAtEnd(el.scrollLeft >= max - 1);
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return undefined;
    syncArrows();
    el.addEventListener("scroll", syncArrows, { passive: true });
    // The arrows also have to answer to the row's contents arriving and to
    // the viewport changing, neither of which fires a scroll event.
    const observer = new ResizeObserver(syncArrows);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", syncArrows);
      observer.disconnect();
    };
  }, [syncArrows, data, loading]);

  const scrollBy = (direction) => {
    const el = scrollerRef.current;
    if (!el) return;
    // A viewport-relative step rather than a card count, so one press
    // advances by what the reader can currently see at any breakpoint.
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: "smooth" });
  };

  const isEmpty = !loading && !error && data?.length === 0;
  // Nothing to scroll through: no arrows, and the row centres its contents
  // instead of hugging the left edge.
  const scrollable = !(atStart && atEnd);

  return (
    <div className={`featuredProducts${className ? ` ${className}` : ""}`}>
      <div className="top">
        <div className="featuredHeading">
          {eyebrow && <span className="featuredEyebrow">{eyebrow}</span>}
          <h1>{title}</h1>
        </div>
        <p>{description}</p>
        {browseHref && (
          <Link className="featuredBrowse" to={browseHref}>
            {browseLabel || `Explore ${title}`}{" "}
            <span aria-hidden="true">↗</span>
          </Link>
        )}
        {scrollable && (
          <div className="carouselNav">
            <button
              type="button"
              aria-label={`Scroll ${title} left`}
              onClick={() => scrollBy(-1)}
              disabled={atStart}
            >
              <WestOutlinedIcon fontSize="inherit" />
            </button>
            <button
              type="button"
              aria-label={`Scroll ${title} right`}
              onClick={() => scrollBy(1)}
              disabled={atEnd}
            >
              <EastOutlinedIcon fontSize="inherit" />
            </button>
          </div>
        )}
      </div>

      {error ? (
        <ErrorState compact message="Please try again in a moment." />
      ) : (
        <div
          className={`bottom${scrollable ? " bottomScrollable" : ""}`}
          ref={scrollerRef}
        >
          {loading
            ? Array.from({ length: PLACEHOLDER_COUNT }).map((_, i) => (
                <CardSkeleton key={i} />
              ))
            : isEmpty
              ? Array.from({ length: PLACEHOLDER_COUNT }).map((_, i) => (
                  <CardPlaceholder
                    key={i}
                    index={i}
                    category={title}
                    theme={query.areaSlug}
                  />
                ))
              : data?.map((item) => <Card item={item} key={item.id} />)}
        </div>
      )}
    </div>
  );
};

export default FeaturedProducts;
