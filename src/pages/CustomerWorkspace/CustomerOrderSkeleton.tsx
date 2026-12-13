import { Skeleton } from "@mui/material";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";

export default function CustomerOrderSkeleton() {
  const { t } = useTranslation();

  return (
    <div
      className="customerPurchasesLoading"
      role="status"
      aria-label={t("customerWorkspace.ordersLoading")}
      aria-busy="true"
    >
      <div
        className="customerPurchaseList customerOrderSkeletonList"
        aria-hidden="true"
      >
        {Array.from({ length: 3 }, (_, index) => (
          <article
            className="customerPurchaseCard customerOrderCard customerOrderSkeleton"
            key={index}
          >
            <div className="customerPurchaseCardTop customerOrderCardTop">
              <div className="customerOrderSkeletonTitle">
                <Skeleton variant="circular" width={32} height={32} />
                <Skeleton variant="text" width={112} height={30} />
              </div>
              <Skeleton variant="rounded" width={92} height={32} />
            </div>
            <div className="customerOrderProduct">
              <Skeleton variant="rounded" width={72} height={72} />
              <div className="customerOrderProductInfo">
                <div className="customerOrderProductHeading">
                  <Skeleton
                    variant="text"
                    width={index === 1 ? "42%" : "54%"}
                    height={24}
                  />
                  <Skeleton variant="rounded" width={104} height={28} />
                </div>
                <Skeleton variant="text" width={58} height={18} />
              </div>
            </div>
            <div className="customerOrderMetrics customerOrderSkeletonMetrics">
              {Array.from({ length: 4 }, (_, metricIndex) => (
                <div key={metricIndex}>
                  <Skeleton variant="text" width="64%" height={16} />
                  <Skeleton variant="text" width="52%" height={18} />
                </div>
              ))}
            </div>
            <div className="customerOrderActions">
              <Skeleton variant="rounded" width={154} height={32} />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
