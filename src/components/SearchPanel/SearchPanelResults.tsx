import { Link } from "react-router-dom";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";
import { formatUsdc } from "../../lib/money";
import type { Area, ProductSearchResult } from "../../api/marketplaceApi";
import type { SearchStatus } from "./useSearchProducts";

interface Props {
  areas: Area[];
  status: SearchStatus;
  results: ProductSearchResult[];
  trimmed: string;
  onClose: () => void;
}

export default function SearchPanelResults({
  areas,
  status,
  results,
  trimmed,
  onClose,
}: Props) {
  return (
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
            {results.length === 1 ? "1 product" : `${results.length} products`}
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
  );
}
