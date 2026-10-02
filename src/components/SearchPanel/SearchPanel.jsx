// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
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
const SearchPanel = ({ open, onClose }) => {
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  // idle | loading | done | error
  const [status, setStatus] = useState("idle");

  useBackButton(open, onClose);

  // Focus the box, lock page scroll and close on Escape while open.
  useEffect(() => {
    if (!open) return undefined;
    inputRef.current?.focus();
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", onKeyDown);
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
        role="dialog"
        aria-modal="true"
        aria-label="Search products"
      >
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

        <form className="searchPanelForm" role="search" onSubmit={handleSubmit}>
          <input
            ref={inputRef}
            type="search"
            className="searchPanelInput"
            placeholder="Search For..."
            aria-label="Search products"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            maxLength={100}
            autoComplete="off"
            enterKeyHint="search"
          />
          <button
            type="submit"
            className="searchPanelSubmit"
            aria-label="Search"
          >
            <SearchIcon />
          </button>
        </form>

        <div className="searchPanelResults" aria-live="polite">
          {status === "loading" && (
            <p className="searchPanelMessage">Searching…</p>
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
                        src={cloudinaryUrl(product.img, 120)}
                        alt=""
                        width={56}
                        height={56}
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
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default SearchPanel;
