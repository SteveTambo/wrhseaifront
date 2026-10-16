import { changeLabel, money } from "./analyticsFormatting";
import type { AnalyticsData } from "./analyticsTypes";

export default function AnalyticsMetrics({ data }: { data: AnalyticsData }) {
  const comparison = data.comparison?.previous || {};
  return (
    <div className="analyticsStatGrid">
      <div className="analyticsStat analyticsStat--accent">
        <span>Net sales</span>
        <strong>{money(data.summary.sales)}</strong>
        {Number(data.summary.refunds || 0) > 0 && (
          <small>
            Net sales · {money(data.summary.refunds)} refunded from{" "}
            {money(data.summary.grossSales)} gross
          </small>
        )}
        <small>{changeLabel(data.summary.sales, comparison.sales)}</small>
      </div>
      <div className="analyticsStat">
        <span>Orders</span>
        <strong>{data.summary.orders || 0}</strong>
        <small>{changeLabel(data.summary.orders, comparison.orders)}</small>
      </div>
      <div className="analyticsStat">
        <span>Units moved</span>
        <strong>{Math.round(data.summary.units || 0)}</strong>
        <small>{changeLabel(data.summary.units, comparison.units)}</small>
      </div>
    </div>
  );
}
