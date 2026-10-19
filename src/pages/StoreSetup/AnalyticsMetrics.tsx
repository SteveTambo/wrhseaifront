import { changeLabel, money } from "./analyticsFormatting";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import type { AnalyticsData } from "./analyticsTypes";

export default function AnalyticsMetrics({ data }: { data: AnalyticsData }) {
  const { t } = useTranslation();
  const comparison = data.comparison?.previous || {};
  return (
    <div className="analyticsStatGrid">
      <div className="analyticsStat analyticsStat--accent">
        <span>{t("merchant.analyticsMetrics.netSales")}</span>
        <strong>{money(data.summary.sales)}</strong>
        {Number(data.summary.refunds || 0) > 0 && (
          <small>
            {t("merchant.analyticsMetrics.netSales2")}{" "}
            {money(data.summary.refunds)}{" "}
            {t("merchant.analyticsMetrics.refundedFrom")}{" "}
            {money(data.summary.grossSales)} gross
          </small>
        )}
        <small>{changeLabel(data.summary.sales, comparison.sales)}</small>
      </div>
      <div className="analyticsStat">
        <span>{t("merchant.analyticsMetrics.orders")}</span>
        <strong>{data.summary.orders || 0}</strong>
        <small>{changeLabel(data.summary.orders, comparison.orders)}</small>
      </div>
      <div className="analyticsStat">
        <span>{t("merchant.analyticsMetrics.unitsMoved")}</span>
        <strong>{Math.round(data.summary.units || 0)}</strong>
        <small>{changeLabel(data.summary.units, comparison.units)}</small>
      </div>
    </div>
  );
}
