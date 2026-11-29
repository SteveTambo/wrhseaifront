import { useEffect, useState } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import {
  fetchPriceTrends,
  type PriceTrendDays,
  type PriceTrendsResponse,
} from "../../api/statusApi";

const RANGES: PriceTrendDays[] = [7, 30, 90, 365];
const CHART = {
  width: 760,
  height: 260,
  left: 72,
  right: 20,
  top: 18,
  bottom: 228,
};

function formatNumber(value: number, locale: string, digits = 2) {
  try {
    return new Intl.NumberFormat(locale, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value);
  } catch {
    return value.toFixed(digits);
  }
}

function formatDate(date: string, locale: string) {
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

function formatPrice(value: number, locale: string) {
  return `${formatNumber(value, locale)} USDC`;
}

function StatusPriceChart({
  area,
  locale,
  label,
}: {
  area: PriceTrendsResponse["areas"][number];
  locale: string;
  label: string;
}) {
  const points = [...area.points].sort((a, b) => a.date.localeCompare(b.date));
  const values = points.map((point) => point.averagePrice);
  const minimum = Math.min(...values);
  const maximum = Math.max(...values);
  const spread = maximum - minimum;
  const padding = spread > 0 ? spread * 0.18 : Math.max(maximum * 0.04, 1);
  const low = Math.max(0, minimum - padding);
  const high = maximum + padding || 1;
  const plotWidth = CHART.width - CHART.left - CHART.right;
  const plotHeight = CHART.bottom - CHART.top;
  const coordinates = points.map((point, index) => ({
    x:
      points.length === 1
        ? CHART.left + plotWidth / 2
        : CHART.left + (index / (points.length - 1)) * plotWidth,
    y:
      CHART.bottom -
      ((point.averagePrice - low) / (high - low || 1)) * plotHeight,
  }));
  const linePath = coordinates
    .map(({ x, y }, index) => `${index === 0 ? "M" : "L"} ${x} ${y}`)
    .join(" ");
  const areaPath =
    points.length > 1
      ? `${linePath} L ${coordinates.at(-1)!.x} ${CHART.bottom} L ${coordinates[0].x} ${CHART.bottom} Z`
      : "";
  const tickCount = 4;
  const dateLabels =
    points.length > 2
      ? [points[0], points[Math.floor((points.length - 1) / 2)], points.at(-1)]
      : points.length === 2
        ? [points[0], points.at(-1)]
        : [points[0]];
  const titleId = `sts-price-chart-${area.slug.replace(/[^a-z0-9-]/gi, "-")}`;

  return (
    <svg
      className="stsPriceChart"
      viewBox={`0 0 ${CHART.width} ${CHART.height}`}
      role="img"
      aria-labelledby={titleId}
      focusable="false"
    >
      <title id={titleId}>
        {label}: {area.name}, {formatPrice(values.at(-1)!, locale)}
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
              {formatNumber(value, locale, high - low < 20 ? 2 : 0)}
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
              dateLabels.length === 1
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

function StatusPriceAreaGrid({
  areas,
  selectedArea,
  locale,
  onSelect,
}: {
  areas: PriceTrendsResponse["areas"];
  selectedArea: PriceTrendsResponse["areas"][number];
  locale: string;
  onSelect: (slug: string) => void;
}) {
  const { t } = useTranslation();

  return (
    <div
      className="stsPriceAreaGrid"
      aria-label={t("status.marketPrices.chooseArea")}
    >
      {areas.map((area) => {
        const latest = area.points.at(-1)?.averagePrice ?? 0;
        const first = area.points[0]?.averagePrice ?? 0;
        const change = first > 0 ? ((latest - first) / first) * 100 : 0;
        return (
          <button
            key={area.id}
            type="button"
            className="stsPriceArea"
            aria-pressed={selectedArea.slug === area.slug}
            aria-label={t("status.marketPrices.selectArea", {
              area: area.name,
            })}
            onClick={() => onSelect(area.slug)}
          >
            <span className="stsPriceAreaName">{area.name}</span>
            <strong>{formatPrice(latest, locale)}</strong>
            <span
              className="stsPriceChange"
              data-direction={change > 0 ? "up" : change < 0 ? "down" : "flat"}
            >
              {`${change > 0 ? "+" : ""}${formatNumber(change, locale, 1)}%`}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function StatusPriceChartCard({
  area,
  days,
  locale,
  generatedAt,
  onDaysChange,
}: {
  area: PriceTrendsResponse["areas"][number];
  days: PriceTrendDays;
  locale: string;
  generatedAt?: string;
  onDaysChange: (days: PriceTrendDays) => void;
}) {
  const { t } = useTranslation();
  const currentPoints = area.points;
  const firstPrice = currentPoints[0]?.averagePrice ?? 0;
  const latestPrice = currentPoints.at(-1)?.averagePrice ?? 0;
  const changePercent =
    firstPrice > 0 ? ((latestPrice - firstPrice) / firstPrice) * 100 : 0;
  const changeText = `${changePercent > 0 ? "+" : ""}${formatNumber(changePercent, locale, 1)}%`;

  return (
    <div className="stsPriceChartCard">
      <div className="stsPriceChartHeader">
        <div>
          <p className="stsPriceChartLabel">
            {t("status.marketPrices.currentAverage")}
          </p>
          <h3>{area.name}</h3>
          <strong className="stsPriceCurrent">
            {formatPrice(latestPrice, locale)}
          </strong>
        </div>
        <div
          className="stsPriceChangeLarge"
          data-direction={
            changePercent > 0 ? "up" : changePercent < 0 ? "down" : "flat"
          }
        >
          <span>{changeText}</span>
          <small>{t("status.marketPrices.periodMovement")}</small>
        </div>
      </div>

      <div
        className="stsPriceRange"
        role="group"
        aria-label={t("status.marketPrices.range")}
      >
        {RANGES.map((range) => (
          <button
            key={range}
            type="button"
            aria-pressed={days === range}
            onClick={() => onDaysChange(range)}
          >
            {t(`status.marketPrices.ranges.${range}`)}
          </button>
        ))}
      </div>

      <div className="stsPricePlot">
        {currentPoints.length > 0 ? (
          <StatusPriceChart
            area={area}
            locale={locale}
            label={t("status.marketPrices.chartLabel")}
          />
        ) : (
          <p className="stsPriceNoPoints">
            {t("status.marketPrices.noHistory")}
          </p>
        )}
      </div>
      <div className="stsPriceChartFooter">
        <span>
          {t("status.marketPrices.productsCount", {
            count: area.productCount,
          })}
        </span>
        {generatedAt ? (
          <time dateTime={generatedAt}>
            {t("status.marketPrices.updated", {
              date: formatDate(generatedAt.slice(0, 10), locale),
            })}
          </time>
        ) : null}
      </div>
    </div>
  );
}

export default function StatusPriceTrends() {
  const { t, i18n } = useTranslation();
  const [days, setDays] = useState<PriceTrendDays>(30);
  const [selectedSlug, setSelectedSlug] = useState("");
  const [reload, setReload] = useState(0);
  const [phase, setPhase] = useState<"loading" | "ready" | "error">("loading");
  const [data, setData] = useState<PriceTrendsResponse | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setPhase("loading");
    fetchPriceTrends({ days, signal: controller.signal })
      .then((result) => {
        if (active) {
          setData(result);
          setPhase("ready");
        }
      })
      .catch(() => {
        if (active && !controller.signal.aborted) setPhase("error");
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [days, reload]);

  const areas = data?.areas ?? [];
  const selectedArea =
    areas.find((area) => area.slug === selectedSlug) ?? areas[0];
  const locale = i18n.language;

  return (
    <section className="stsPriceDashboard" aria-labelledby="sts-price-heading">
      <header className="stsPriceHeader">
        <div>
          <p className="stsPriceEyebrow">{t("status.marketPrices.eyebrow")}</p>
          <h2 className="stsHeading" id="sts-price-heading">
            {t("status.marketPrices.heading")}
          </h2>
          <p className="stsPriceLead">{t("status.marketPrices.lead")}</p>
        </div>
        <div className="stsPriceBadges">
          {import.meta.env.DEV ? (
            <span className="stsPriceDemo">
              {t("status.marketPrices.localPreview")}
            </span>
          ) : null}
          <span className="stsPriceUnit">
            {t("status.marketPrices.dailyAverage")}
          </span>
        </div>
      </header>

      {phase === "loading" ? (
        <div
          className="stsPriceLoading"
          role="status"
          aria-label={t("status.marketPrices.loading")}
        >
          <span />
          <span />
          <span />
        </div>
      ) : null}

      {phase === "error" ? (
        <div className="stsPriceMessage" role="alert">
          <p>{t("status.marketPrices.error")}</p>
          <button
            type="button"
            className="stsPriceRetry"
            onClick={() => setReload((count) => count + 1)}
          >
            {t("status.retry")}
          </button>
        </div>
      ) : null}

      {phase === "ready" && areas.length === 0 ? (
        <p className="stsPriceMessage" role="status">
          {t("status.marketPrices.noHistory")}
        </p>
      ) : null}

      {phase === "ready" && selectedArea ? (
        <>
          <StatusPriceAreaGrid
            areas={areas}
            selectedArea={selectedArea}
            locale={locale}
            onSelect={setSelectedSlug}
          />
          <StatusPriceChartCard
            area={selectedArea}
            days={days}
            locale={locale}
            generatedAt={data?.generatedAt}
            onDaysChange={setDays}
          />
        </>
      ) : null}
    </section>
  );
}
