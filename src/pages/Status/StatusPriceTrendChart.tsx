import type { PriceTrendsResponse } from "../../api/statusApi";

export type PriceTrendMetric = "price" | "quantity" | "priceQuantity";

type PriceTrendPoint = PriceTrendsResponse["areas"][number]["points"][number];

export function getPriceTrendValue(
  point: PriceTrendPoint,
  metric: PriceTrendMetric,
): number | null {
  if (metric === "price") return point.averagePrice;
  if (point.averageQuantity === null) return null;
  return metric === "quantity"
    ? point.averageQuantity
    : point.averagePrice * point.averageQuantity;
}

const CHART = {
  width: 760,
  height: 260,
  left: 72,
  right: 20,
  top: 18,
  bottom: 228,
};

export function formatNumber(value: number, locale: string, digits = 2) {
  try {
    return new Intl.NumberFormat(locale, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value);
  } catch {
    return value.toFixed(digits);
  }
}

export function formatDate(date: string, locale: string) {
  const parsed = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return date;
  try {
    return new Intl.DateTimeFormat(locale, {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    }).format(parsed);
  } catch {
    return date;
  }
}

export function formatPrice(value: number, locale: string) {
  return `${formatNumber(value, locale)} USDC`;
}

export function formatQuantity(value: number, locale: string, unit: string) {
  return `${formatNumber(value, locale, 1)} ${unit}`;
}

export function StatusPriceChart({
  area,
  locale,
  label,
  metric,
  quantityUnit,
}: {
  area: PriceTrendsResponse["areas"][number];
  locale: string;
  label: string;
  metric: PriceTrendMetric;
  quantityUnit: string;
}) {
  const timeline = [...area.points].sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  const points = timeline.filter(
    (point) => getPriceTrendValue(point, metric) !== null,
  );
  const values = points.map((point) => getPriceTrendValue(point, metric)!);
  const minimum = Math.min(...values);
  const maximum = Math.max(...values);
  const spread = maximum - minimum;
  const padding = spread > 0 ? spread * 0.18 : Math.max(maximum * 0.04, 1);
  const low = Math.max(0, minimum - padding);
  const high = maximum + padding || 1;
  const plotWidth = CHART.width - CHART.left - CHART.right;
  const plotHeight = CHART.bottom - CHART.top;
  const firstDay = new Date(`${timeline[0].date}T00:00:00.000Z`).getTime();
  const lastDay = new Date(`${timeline.at(-1)!.date}T00:00:00.000Z`).getTime();
  const coordinates = points.map((point, index) => {
    const day = new Date(`${point.date}T00:00:00.000Z`).getTime();
    return {
      x:
        firstDay === lastDay
          ? CHART.left + plotWidth / 2
          : CHART.left + ((day - firstDay) / (lastDay - firstDay)) * plotWidth,
      y:
        CHART.bottom - ((values[index] - low) / (high - low || 1)) * plotHeight,
    };
  });
  const linePath = coordinates
    .map(({ x, y }, index) => `${index === 0 ? "M" : "L"} ${x} ${y}`)
    .join(" ");
  const areaPath =
    points.length > 1
      ? `${linePath} L ${coordinates.at(-1)!.x} ${CHART.bottom} L ${coordinates[0].x} ${CHART.bottom} Z`
      : "";
  const tickCount = 4;
  const dateLabels =
    timeline.length > 2
      ? [
          timeline[0],
          timeline[Math.floor((timeline.length - 1) / 2)],
          timeline.at(-1),
        ]
      : timeline.length === 2
        ? [timeline[0], timeline.at(-1)]
        : [timeline[0]];
  const titleId = `sts-${metric}-chart-${area.slug.replace(/[^a-z0-9-]/gi, "-")}`;
  const latestValue = values.at(-1)!;
  const latestLabel =
    metric === "price"
      ? formatPrice(latestValue, locale)
      : metric === "quantity"
        ? formatQuantity(latestValue, locale, quantityUnit)
        : `${formatNumber(latestValue, locale)} ${quantityUnit}`;

  return (
    <svg
      className="stsPriceChart"
      viewBox={`0 0 ${CHART.width} ${CHART.height}`}
      role="img"
      aria-labelledby={titleId}
      focusable="false"
    >
      <title id={titleId}>
        {label}: {area.name}, {latestLabel}
      </title>
      {Array.from({ length: tickCount }, (_, index) => {
        const ratio = index / (tickCount - 1);
        const y = CHART.top + ratio * plotHeight;
        const value = high - ratio * (high - low);
        return (
          <g key={index}>
            <line
              x1={CHART.left}
              x2={CHART.width - CHART.right}
              y1={y}
              y2={y}
              className="stsPriceGridLine"
            />
            <text x={CHART.left - 10} y={y + 4} textAnchor="end">
              {formatNumber(
                value,
                locale,
                metric === "quantity" ? 1 : high - low < 20 ? 2 : 0,
              )}
            </text>
          </g>
        );
      })}
      {areaPath ? <path d={areaPath} className="stsPriceAreaFill" /> : null}
      {linePath ? <path d={linePath} className="stsPriceLine" /> : null}
      {coordinates.length > 0 ? (
        <circle
          cx={coordinates.at(-1)!.x}
          cy={coordinates.at(-1)!.y}
          r="5"
          className="stsPriceLastPoint"
        />
      ) : null}
      {dateLabels.map((point, index) =>
        point ? (
          <text
            key={`${point.date}-${index}`}
            x={
              timeline.length === 1
                ? CHART.left + plotWidth / 2
                : dateLabels.length === 2
                  ? index === 0
                    ? CHART.left
                    : CHART.width - CHART.right
                  : index === 0
                    ? CHART.left
                    : index === 1
                      ? CHART.left + plotWidth / 2
                      : CHART.width - CHART.right
            }
            y={CHART.height - 4}
            textAnchor={
              dateLabels.length === 1
                ? "middle"
                : dateLabels.length === 2
                  ? index === 0
                    ? "start"
                    : "end"
                  : index === 0
                    ? "start"
                    : index === 1
                      ? "middle"
                      : "end"
            }
          >
            {formatDate(point.date, locale)}
          </text>
        ) : null,
      )}
    </svg>
  );
}
