import { saveTextFile } from "../../lib/saveTextFile";
import type { AnalyticsData, AnalyticsScope } from "./analyticsTypes";

export function downloadAnalyticsCsv(
  data: AnalyticsData,
  days: number,
  scope: AnalyticsScope,
): Promise<unknown> {
  const csvCell = (value: unknown) => {
    const text = String(value ?? "");
    const safe =
      typeof value === "string" && /^[\s]*[=+\-@]/.test(text)
        ? `'${text}`
        : text;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  const rows: Array<Array<unknown>> = [
    ["WRHSE analytics export"],
    ["Period", `${data.range.from} to ${data.range.to}`],
    ["Scope", scope],
    ["Days", days],
    [],
    ["Metric", "Current period", "Prior period"],
    ["Sales (USDC)", data.summary.sales, data.comparison?.previous?.sales || 0],
    ["Gross sales (USDC)", data.summary.grossSales ?? data.summary.sales],
    ["Refunds (USDC)", data.summary.refunds || 0],
    ["Net sales (USDC)", data.summary.netSales ?? data.summary.sales],
    ["Orders", data.summary.orders, data.comparison?.previous?.orders || 0],
    ["Units", data.summary.units, data.comparison?.previous?.units || 0],
    [],
    ["Top products", "Sales (USDC)", "Units", "Orders"],
    ...(data.products || []).map((product) => [
      product.title,
      product.sales,
      product.units,
      product.orders,
    ]),
    [],
    ["Daily sales", "Sales (USDC)", "Orders"],
    ...(data.timeline || []).map((day) => [day.date, day.sales, day.orders]),
  ];
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\n");
  return saveTextFile(
    `wrhse-analytics-${data.range.from}-to-${data.range.to}.csv`,
    csv,
    { type: "text/csv" },
  );
}
