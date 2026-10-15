// @ts-nocheck
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation, useNavigate } from "react-router-dom";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { searchProducts } from "../../api/marketplaceApi";
import useBackButton from "../../hooks/useBackButton";
import { detectCountry } from "../../lib/detectCountry";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";
import { formatUsdc } from "../../lib/money";
import "./SearchPanel.scss";

// Waits for a pause in typing so a word costs one request, not one per key.
const SEARCH_DEBOUNCE_MS = 250;
const MIN_QUERY_LENGTH = 2;

// Search from the navbar. A panel drops from the top on desktop and fills
// the screen on phones; results come from GET /products/search, the same
// fuzzy catalog index the assistant uses. Rendered into <body> because the
// navbar's backdrop-filter would otherwise trap a fixed overlay inside it.
// `areas` (from the Navbar, which already loads them) fill the empty state.
/**
 * @param {{ open: boolean, onClose: () => void, areas?: import("../../api/marketplaceApi").Area[] }} props
 */
const SearchPanel = ({ open, onClose, areas = [] }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const previousLocationKeyRef = useRef(location.key);
  const inputRef = useRef(null);
  const panelRef = useRef(null);
  const returnFocusRef = useRef(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  // idle | loading | done | error
  const [status, setStatus] = useState("idle");

  useBackButton(open, onClose);

  useEffect(() => {
    if (previousLocationKeyRef.current !== location.key) {
      previousLocationKeyRef.current = location.key;
      if (open) onClose();
    }
  }, [location.key, onClose, open]);

  // Focus the box, lock page scroll and close on Escape while open.
  useEffect(() => {
    if (!open) return undefined;
    returnFocusRef.current = document.activeElement;
    inputRef.current?.focus();
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    const inertSiblings = [...document.body.children]
      .filter((child) => !child.classList.contains("searchPanelRoot"))
      .map((child) => [child, child.inert]);
    inertSiblings.forEach(([child]) => {
      child.inert = true;
    });
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = panelRef.current?.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length) {
        event.preventDefault();
        panelRef.current?.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = overflow;
      inertSiblings.forEach(([child, wasInert]) => {
        child.inert = wasInert;
      });
      document.removeEventListener("keydown", onKeyDown);
      if (returnFocusRef.current?.isConnected) returnFocusRef.current.focus();
    };
  }, [open, onClose]);

  // Start fresh each time it opens.
  useEffect(() => {
    if (open) return;
    setQuery("");
    setResults([]);
    setStatus("idle");
  }, [open]);

  const trimmed = query.trim();

  useEffect(() => {
    if (!open || trimmed.length < MIN_QUERY_LENGTH) {
      setResults([]);
      setStatus("idle");
      return undefined;
    }
    // Aborting the previous request keeps a slow, stale answer from
    // replacing the results for what the buyer has typed since.
    const controller = new AbortController();
    setStatus("loading");
    const timer = setTimeout(() => {
      // Cached after the first lookup. Local stores elsewhere are hidden,
      // as on the area pages.
      detectCountry()
        .then((country) =>
          searchProducts(trimmed, {
            signal: controller.signal,
            buyerCountry: country ? String(country).toUpperCase() : undefined,
          }),
        )
        .then((found) => {
          setResults(found);
          setStatus("done");
        })
        .catch(() => {
          if (!controller.signal.aborted) setStatus("error");
        });
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, trimmed]);

  // Enter opens the best match, so a buyer who knows the name gets there
  // in one step.
  const handleSubmit = (event) => {
    event.preventDefault();
    if (status === "done" && results[0]) {
      navigate(`/product/${results[0].id}`);
      onClose();
    }
  };

  if (!open || typeof document === "undefined") return null;

  return createPortal(
    <div className="searchPanelRoot">
      <div
        className="searchPanelBackdrop"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className="searchPanel"
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Search products"
      >
        <div className="searchPanelInner">
          <div className="searchPanelHeader">
            <span className="searchPanelLogo" aria-hidden="true">
              WRHSE
            </span>
            <button
              type="button"
              className="searchPanelClose"
              onClick={onClose}
              aria-label="Close search"
            >
              <CloseIcon />
            </button>
          </div>

          <form
            className="searchPanelForm"
            role="search"
            onSubmit={handleSubmit}
          >
            <SearchIcon className="searchPanelLeadIcon" aria-hidden="true" />
            <input
              ref={inputRef}
              type="search"
              className="searchPanelInput"
              placeholder="Search products, brands, drops…"
              aria-label="Search products"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              maxLength={100}
              autoComplete="off"
              enterKeyHint="search"
            />
            {query ? (
              <button
                type="button"
                className="searchPanelClear"
                onClick={() => {
                  setQuery("");
                  inputRef.current?.focus();
                }}
                aria-label="Clear search"
              >
                <CloseIcon />
              </button>
            ) : (
              <kbd className="searchPanelKbd" aria-hidden="true">
                Esc
              </kbd>
            )}
            <button
              type="submit"
              className="searchPanelSubmit"
              aria-label="Search"
            >
              <ArrowForwardIcon />
            </button>
          </form>

          <div className="searchPanelResults" aria-live="polite">
            {status === "idle" && areas.length > 0 && (
              <div className="searchPanelSuggest">
                <p className="searchPanelEyebrow">Browse areas</p>
                <div className="searchPanelChips">
                  {areas.map((area) => (
                    <Link
                      key={area.id}
                      to={`/area/${area.slug}`}
                      className="searchPanelChip"
                      onClick={onClose}
                    >
                      {area.name}
                    </Link>
                  ))}
                </div>
              </div>
            )}
            {status === "loading" && (
              <div className="searchPanelSkeleton" role="status">
                <span className="srOnly">Searching…</span>
                {[0, 1, 2].map((row) => (
                  <span
                    key={row}
                    className="searchPanelSkeletonRow"
                    aria-hidden="true"
                  >
                    <span className="searchPanelSkeletonThumb" />
                    <span className="searchPanelSkeletonText" />
                  </span>
                ))}
              </div>
            )}
            {status === "error" && (
              <p className="searchPanelMessage">
                Search isn&apos;t available right now. Try again shortly.
              </p>
            )}
            {status === "done" && results.length === 0 && (
              <p className="searchPanelMessage">
                No products match &ldquo;{trimmed}&rdquo;.
              </p>
            )}
            {status === "done" && results.length > 0 && (
              <>
                <p className="searchPanelEyebrow">
                  {results.length === 1
                    ? "1 product"
                    : `${results.length} products`}
                </p>
                <ul className="searchPanelList">
                  {results.map((product) => (
                    <li key={product.id}>
                      <Link
                        to={`/product/${product.id}`}
                        className="searchPanelResult"
                        onClick={onClose}
                      >
                        {product.img ? (
                          <img
                            src={cloudinaryUrl(product.img, 160)}
                            alt=""
                            width={52}
                            height={52}
                            loading="lazy"
                          />
                        ) : (
                          <span
                            className="searchPanelThumbEmpty"
                            aria-hidden="true"
                          />
                        )}
                        <span className="searchPanelResultTitle">
                          {product.title || "Untitled product"}
                        </span>
                        {product.price != null && (
                          <span className="searchPanelResultPrice">
                            {formatUsdc(product.price)} USDC
                          </span>
                        )}
                        <ArrowForwardIcon
                          className="searchPanelResultArrow"
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default SearchPanel;
