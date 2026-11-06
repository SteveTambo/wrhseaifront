import ErrorState from "../../components/ErrorState/ErrorState";
import React, { memo } from "react";
import type { Ref } from "react";
import { Link } from "react-router-dom";
import Skeleton, { SkeletonTheme } from "react-loading-skeleton";
import WestOutlinedIcon from "@mui/icons-material/WestOutlined";
import EastOutlinedIcon from "@mui/icons-material/EastOutlined";
import { cloudinaryUrl } from "../../lib/cloudinaryImage";
import { prefetchRouteOnIntent } from "../../lib/routePrefetch";
import type { Store } from "../../api/marketplaceApi";
import { useTranslation } from "../../i18n";

interface AreaStoreShelfProps {
  buyerCountry: string | undefined;
  storesQuery: {
    isPending: boolean;
    isError?: boolean;
    refetch?: () => unknown;
  };
  stores: Store[];
  storeScrollerRef: Ref<HTMLDivElement>;
  onScrollStores: (direction: number) => void;
}

const areaStoreCardClassName = (hasLogo: string | null | undefined) =>
  hasLogo ? "areaStoreCard" : "areaStoreCard areaStoreCard--no-logo";

const getStoreInitials = (name: string) => {
  const words = String(name || "")
    .trim()
    .split(/\s+/);
  const initials = [];
  let nameParts = 0;

  for (const word of words) {
    if (word === "&" && nameParts > 0 && nameParts < 2) {
      initials.push("&");
      continue;
    }
    if (!/[a-z0-9]/i.test(word)) continue;
    initials.push(word[0]);
    nameParts += 1;
    if (nameParts === 2) break;
  }

  return initials.join("").toUpperCase();
};

function AreaStoreShelf({
  buyerCountry,
  storesQuery,
  stores,
  storeScrollerRef,
  onScrollStores,
}: AreaStoreShelfProps) {
  const { t } = useTranslation();
  const priorityLogoIndex = stores.findIndex((store) => store.logoUrl);

  return (
    <section className="areaStores">
      <div className="areaSectionHead">
        {stores?.length > 4 && (
          <div className="areaStoreNav">
            <button
              type="button"
              aria-label={t("catalog.scrollStoresLeft")}
              onClick={() => onScrollStores(-1)}
            >
              <WestOutlinedIcon fontSize="inherit" />
            </button>
            <button
              type="button"
              aria-label={t("catalog.scrollStoresRight")}
              onClick={() => onScrollStores(1)}
            >
              <EastOutlinedIcon fontSize="inherit" />
            </button>
          </div>
        )}
      </div>
      {buyerCountry === undefined || storesQuery.isPending ? (
        <SkeletonTheme
          baseColor="var(--color-area-shelf-skeleton)"
          highlightColor="var(--color-area-shelf-skeleton-highlight)"
        >
          <div className="areaShelf">
            <div className="areaShelfLedge" aria-hidden="true" />
            <div className="areaStoreScroller">
              {Array.from({ length: 4 }).map((_, index) => (
                <div className="areaStoreCard" key={index}>
                  <Skeleton circle width={88} height={88} />
                  <span className="areaStoreCardName">
                    <Skeleton width={70} height={12} />
                  </span>
                </div>
              ))}
            </div>
          </div>
        </SkeletonTheme>
      ) : stores.length === 0 && storesQuery.isError ? (
        // A failed request is not an empty area: say so and offer a retry.
        <ErrorState compact message={t("catalog.pleaseTryAgain")}>
          <button type="button" onClick={() => storesQuery.refetch?.()}>
            {t("catalog.tryAgain")}
          </button>
        </ErrorState>
      ) : stores.length === 0 ? (
        <p className="areaEmpty">{t("catalog.noStores")}</p>
      ) : (
        <div className="areaShelf">
          <div className="areaShelfLedge" aria-hidden="true" />
          <div className="areaStoreScroller" ref={storeScrollerRef}>
            {stores.map((store, index) => (
              <Link
                className={areaStoreCardClassName(store.logoUrl)}
                to={`/store/${store.tenantSlug}`}
                title={store.name}
                key={store.id}
                {...prefetchRouteOnIntent(`/store/${store.tenantSlug}`)}
              >
                {store.logoUrl ? (
                  <img
                    src={cloudinaryUrl(store.logoUrl, 176)}
                    alt=""
                    loading={index === priorityLogoIndex ? "eager" : "lazy"}
                    fetchPriority={
                      index === priorityLogoIndex ? "high" : "auto"
                    }
                    width={88}
                    height={88}
                  />
                ) : (
                  <div className="areaStoreCardPlaceholder">
                    {getStoreInitials(store.name)}
                  </div>
                )}
                <span className="areaStoreCardName">
                  <span>{store.name}</span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export default memo(AreaStoreShelf);
