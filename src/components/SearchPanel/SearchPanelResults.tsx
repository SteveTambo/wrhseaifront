import { Link } from "react-router-dom";
import { useTranslation } from "../../i18n";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";
import { formatUsdc } from "../../lib/money";
import type { Area, ProductSearchResult } from "../../api/marketplaceApi";
import type { SearchStatus } from "./useSearchProducts";

interface Props {
  areas: Area[];
  areasLoading: boolean;
  status: SearchStatus;
  results: ProductSearchResult[];
  trimmed: string;
  onClose: () => void;
}

export default function SearchPanelResults({
  areas,
  areasLoading,
  status,
  results,
  trimmed,
  onClose,
}: Props) {
  const { t } = useTranslation();
  return (
    <div className="searchPanelResults" aria-live="polite">
      {status === "idle" && areas.length > 0 && (
        <div>
          <p className="searchPanelEyebrow">{t("search.browseAreas")}</p>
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
      {status === "idle" && areas.length === 0 && areasLoading && (
        <div className="searchPanelAreaLoading" role="status" aria-busy="true">
          <p className="searchPanelAreaLoadingText">{t("nav.loadingAreas")}</p>
          <div className="searchPanelChips" aria-hidden="true">
            {[0, 1, 2, 3].map((chip) => (
              <span key={chip} className="searchPanelAreaSkeletonChip" />
            ))}
          </div>
        </div>
      )}
      {status === "loading" && (
        <div className="searchPanelSkeleton" role="status">
          <span className="srOnly">{t("search.searching")}</span>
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
        <p className="searchPanelMessage">{t("search.unavailable")}</p>
      )}
      {status === "done" && results.length === 0 && (
        <p className="searchPanelMessage">
          {t("search.noMatch", { query: trimmed })}
        </p>
      )}
      {status === "done" && results.length > 0 && (
        <>
          <p className="searchPanelEyebrow">
            {t("search.productCount", { count: results.length })}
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
                    {product.title || t("search.untitled")}
                  </span>
                  {product.price != null && (
                    <span className="searchPanelResultPrice">
                      {t("search.priceUsdc", {
                        price: formatUsdc(product.price),
                      })}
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
  );
}
