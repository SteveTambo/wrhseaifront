import { useEffect, useRef, useState } from "react";
import { useTranslation } from "../../i18n";
import type { FormEvent } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import type { Area } from "../../api/marketplaceApi";
import useBackButton from "../../hooks/useBackButton";
import SearchPanelResults from "./SearchPanelResults";
import { useSearchPanelFocus } from "./useSearchPanelFocus";
import { useSearchProducts } from "./useSearchProducts";
import "./SearchPanel.scss";

interface Props {
  open: boolean;
  onClose: () => void;
  areas?: Area[];
  areasLoading?: boolean;
}

const SearchPanel = ({
  open,
  onClose,
  areas = [],
  areasLoading = false,
}: Props) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const previousLocationKeyRef = useRef(location.key);
  const [query, setQuery] = useState("");
  const { inputRef, panelRef } = useSearchPanelFocus(open, onClose);
  const { results, status, trimmed } = useSearchProducts(open, query);

  useBackButton(open, onClose);

  useEffect(() => {
    if (previousLocationKeyRef.current !== location.key) {
      previousLocationKeyRef.current = location.key;
      if (open) onClose();
    }
  }, [location.key, onClose, open]);

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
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
        aria-label={t("search.panelLabel")}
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
              aria-label={t("search.close")}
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
              placeholder={t("search.placeholder")}
              aria-label={t("search.panelLabel")}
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
                aria-label={t("search.clear")}
              >
                <CloseIcon />
              </button>
            ) : (
              <kbd className="searchPanelKbd" aria-hidden="true">
                {t("search.escape")}
              </kbd>
            )}
            <button
              type="submit"
              className="searchPanelSubmit"
              aria-label={t("search.submit")}
            >
              <ArrowForwardIcon />
            </button>
          </form>
          <SearchPanelResults
            areas={areas}
            areasLoading={areasLoading}
            status={status}
            results={results}
            trimmed={trimmed}
            onClose={onClose}
          />
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default SearchPanel;
