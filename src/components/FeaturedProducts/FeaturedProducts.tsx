import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import WestOutlinedIcon from "@mui/icons-material/WestOutlined";
import EastOutlinedIcon from "@mui/icons-material/EastOutlined";
import "./FeaturedProducts.scss";
import Card from "../Card/Card";
import CardSkeleton from "../Card/CardSkeleton";
import CardPlaceholder from "../Card/CardPlaceholder";
import ErrorState from "../ErrorState/ErrorState";
import { fetchProducts } from "../../api/marketplaceApi";
import type { Product } from "../../api/marketplaceApi";
import { EVENT_STAGE_LABELS } from "../../lib/eventStage";
import type { CinemaDetails } from "../../lib/cinema";
import { cachedCountry, detectCountry } from "../../lib/detectCountry";
import { Link } from "react-router-dom";
import { useTranslation } from "../../i18n";
import { prefetchRouteOnIntent } from "../../lib/routePrefetch";

// How many placeholders stand in for an empty row. Enough to fill the
// scroller at desktop width so the row doesn't look truncated.
const PLACEHOLDER_COUNT = 4;

type FeaturedProduct = Product & {
  img?: string | null;
  img2?: string | null;
  eventStage?: keyof typeof EVENT_STAGE_LABELS | null;
  admissionKind?: string | null;
  isPinned?: boolean;
  isNew?: boolean;
  cinemaScreening?: CinemaDetails | null;
};

type PlaceholderTheme = "beauty" | "food" | "cinema";

interface FeaturedProductsProps {
  title: string;
  description: string;
  query: Record<string, string>;
  className?: string;
  eyebrow?: string;
  browseHref?: string;
  browseLabel?: string;
  fallbackToGlobal?: boolean;
}

interface FeaturedProductsContentProps {
  loading: boolean;
  isEmpty: boolean;
  data: FeaturedProduct[] | undefined;
  title: string;
  query: Record<string, string>;
}

export async function fetchFeaturedProducts(
  query: Record<string, string>,
  buyerCountry: string | undefined,
  fallbackToGlobal: boolean,
) {
  const products = await fetchProducts({
    ...query,
    buyerCountry,
    pageSize: 12,
  });
  if (fallbackToGlobal && products.length === 0 && buyerCountry !== undefined)
    return fetchProducts({ ...query, globalOnly: "true", pageSize: 12 });
  return products;
}

const FeaturedProductCards = ({
  items,
}: {
  items: FeaturedProduct[] | undefined;
}) =>
  items?.map((item, index) => (
    <Card item={item} key={item.id} priority={index < 2} />
  ));

const FeaturedProductsContent = ({
  loading,
  isEmpty,
  data,
  title,
  query,
}: FeaturedProductsContentProps) => {
  if (loading)
    return Array.from({ length: PLACEHOLDER_COUNT }).map((_, index) => (
      <CardSkeleton key={index} />
    ));
  if (isEmpty)
    return Array.from({ length: PLACEHOLDER_COUNT }).map((_, index) => (
      <CardPlaceholder
        key={index}
        index={index}
        category={title}
        theme={
          query.areaSlug === "beauty" ||
          query.areaSlug === "food" ||
          query.areaSlug === "cinema"
            ? (query.areaSlug satisfies PlaceholderTheme)
            : undefined
        }
      />
    ));
  return <FeaturedProductCards items={data} />;
};

const BrowseLinkGlyph = () => (
  <>
    <svg
      className="featuredBrowseMobileGlyph"
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M5.5 25.5c2.1-6.1 5.6-10.4 12.1-12.4" />
      <path d="M15 6.5h10v10M25 6.5 13.8 17.7" />
      <path d="m7 7.2.9 2.3 2.3.9-2.3.9-.9 2.3-.9-2.3-2.3-.9 2.3-.9z" />
      <circle cx="5.5" cy="25.5" r="1.7" />
    </svg>
  </>
);

const FeaturedBrowseLink = ({
  href,
  title,
  label,
}: {
  href: string;
  title: string;
  label?: string;
}) => (
  <Link className="featuredBrowse" to={href} {...prefetchRouteOnIntent(href)}>
    {label || `Explore ${title}`} <BrowseLinkGlyph />
  </Link>
);

// A homepage product row as a swipeable carousel. `query` goes straight
// to /products (e.g. { type: "featured" } or { eventStage: "any" }).
//
// Native scrolling with scroll-snap rather than a JS drag, so momentum and
// accessibility work and it can't fight vertical scrolling on touch. The
// arrows are for pointer devices and hide when there's nothing to scroll.
const FeaturedProducts = ({
  title,
  description,
  query,
  className = "",
  eyebrow,
  browseHref,
  browseLabel,
  fallbackToGlobal = false,
}: FeaturedProductsProps) => {
  const { t } = useTranslation();
  // The row only shows what this buyer's country can be sold to, as the area
  // and store pages do; hold the request until the country is known.
  const [buyerCountry, setBuyerCountry] = useState(() =>
    cachedCountry()?.toUpperCase(),
  );
  // Rows below the fold wait until they are about to scroll into view, so the
  // homepage doesn't send every row's request at once (the API may be waking
  // from a cold start). Without IntersectionObserver the row loads at once.
  const rootRef = useRef<HTMLDivElement>(null);
  const [nearView, setNearView] = useState(false);
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setNearView(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries: IntersectionObserverEntry[]) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNearView(true);
          observer.disconnect();
        }
      },
      { rootMargin: "400px 0px" },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!nearView) return undefined;
    let cancelled = false;
    detectCountry().then((code) => {
      if (!cancelled) setBuyerCountry(code.toUpperCase());
    });
    return () => {
      cancelled = true;
    };
  }, [nearView]);
  const productsQuery = useQuery({
    queryKey: ["products", "featured", query, buyerCountry],
    queryFn: () => fetchFeaturedProducts(query, buyerCountry, fallbackToGlobal),
    enabled: nearView && buyerCountry !== undefined,
    retry: false,
  });
  const data = productsQuery.data;
  const loading = productsQuery.isPending;
  const error = productsQuery.isError;
  const scrollerRef = useRef<HTMLDivElement>(null);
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

  const scrollBy = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    // A viewport-relative step rather than a card count, so one press
    // advances by what the reader can currently see at any breakpoint.
    const reduceMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({
      left: direction * el.clientWidth * 0.8,
      behavior: reduceMotion ? "auto" : "smooth",
    });
  };

  const isEmpty = !loading && !error && data?.length === 0;
  // Nothing to scroll through: no arrows, and the row centres its contents
  // instead of hugging the left edge.
  const scrollable = !(atStart && atEnd);

  return (
    <div
      ref={rootRef}
      className={`featuredProducts${className ? ` ${className}` : ""}`}
    >
      <div className="top">
        <div className="featuredHeading">
          {eyebrow && <span className="featuredEyebrow">{eyebrow}</span>}
          <h2>{title}</h2>
        </div>
        <p>{description}</p>
        {browseHref && (
          <FeaturedBrowseLink
            href={browseHref}
            title={title}
            label={browseLabel}
          />
        )}
        {scrollable && (
          <div className="carouselNav">
            <button
              type="button"
              aria-label={t("catalog.scrollProductsLeft", { title })}
              onClick={() => scrollBy(-1)}
              disabled={atStart}
            >
              <WestOutlinedIcon fontSize="inherit" />
            </button>
            <button
              type="button"
              aria-label={t("catalog.scrollProductsRight", { title })}
              onClick={() => scrollBy(1)}
              disabled={atEnd}
            >
              <EastOutlinedIcon fontSize="inherit" />
            </button>
          </div>
        )}
      </div>

      {error ? (
        <ErrorState compact message={t("catalog.pleaseTryAgain")}>
          <button type="button" onClick={() => productsQuery.refetch()}>
            {t("catalog.tryAgain")}
          </button>
        </ErrorState>
      ) : (
        <div
          className={`bottom${scrollable ? " bottomScrollable" : ""}`}
          ref={scrollerRef}
        >
          <FeaturedProductsContent
            loading={loading}
            isEmpty={isEmpty}
            data={data}
            title={title}
            query={query}
          />
        </div>
      )}
    </div>
  );
};

export default FeaturedProducts;
