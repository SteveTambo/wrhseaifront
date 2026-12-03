import { useEffect, useState } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import {
  fetchPriceTrends,
  type PriceTrendDays,
  type PriceTrendsResponse,
} from "../../api/statusApi";
import {
  formatDate,
  formatNumber,
  formatPrice,
  formatQuantity,
  getPriceTrendValue,
  type PriceTrendMetric,
  StatusPriceChart,
} from "./StatusPriceTrendChart";

const RANGES: PriceTrendDays[] = [7, 30, 90, 365];

function StatusPriceAreaGrid({
  areas,
  selectedArea,
  metric,
  locale,
  onSelect,
}: {
  areas: PriceTrendsResponse["areas"];
  selectedArea: PriceTrendsResponse["areas"][number];
  metric: PriceTrendMetric;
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
        const points = area.points.filter(
          (point) => getPriceTrendValue(point, metric) !== null,
        );
        const valueFor = (point: (typeof points)[number]) =>
          getPriceTrendValue(point, metric)!;
        const first = points.length > 0 ? valueFor(points[0]) : null;
        const latest =
          points.length > 0 ? valueFor(points[points.length - 1]) : null;
        const change =
          first !== null && first > 0 && latest !== null
            ? ((latest - first) / first) * 100
            : null;
        return (
          <button
            key={area.id}
            type="button"
            className="stsPriceArea"
            aria-pressed={selectedArea.slug === area.slug}
            aria-label={t(
              metric === "price"
                ? "status.marketPrices.selectArea"
                : metric === "quantity"
                  ? "status.marketPrices.selectQuantityArea"
                  : "status.marketPrices.selectPriceQuantityArea",
              { area: area.name },
            )}
            onClick={() => onSelect(area.slug)}
          >
            <span className="stsPriceAreaName">{area.name}</span>
            <strong>
              {latest === null
                ? "—"
                : metric === "price"
                  ? formatPrice(latest, locale)
                  : metric === "quantity"
                    ? formatQuantity(
                        latest,
                        locale,
                        t("status.marketPrices.quantityUnit"),
                      )
                    : `${formatNumber(latest, locale)} ${t("status.marketPrices.priceQuantityUnit")}`}
            </strong>
            <span
              className="stsPriceChange"
              data-direction={
                change === null
                  ? "flat"
                  : change > 0
                    ? "up"
                    : change < 0
                      ? "down"
                      : "flat"
              }
            >
              {change === null
                ? "—"
                : `${change > 0 ? "+" : ""}${formatNumber(change, locale, 1)}%`}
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
  metric,
  locale,
  generatedAt,
  onDaysChange,
}: {
  area: PriceTrendsResponse["areas"][number];
  days: PriceTrendDays;
  metric: PriceTrendMetric;
  locale: string;
  generatedAt?: string;
  onDaysChange: (days: PriceTrendDays) => void;
}) {
  const { t } = useTranslation();
  const currentPoints = area.points.filter(
    (point) => getPriceTrendValue(point, metric) !== null,
  );
  const valueFor = (point: (typeof currentPoints)[number]) =>
    getPriceTrendValue(point, metric)!;
  const firstValue =
    currentPoints.length > 0 ? valueFor(currentPoints[0]) : null;
  const latestValue =
    currentPoints.length > 0
      ? valueFor(currentPoints[currentPoints.length - 1])
      : null;
  const changePercent =
    firstValue !== null && firstValue > 0 && latestValue !== null
      ? ((latestValue - firstValue) / firstValue) * 100
      : null;
  const changeText =
    changePercent === null
      ? "—"
      : `${changePercent > 0 ? "+" : ""}${formatNumber(changePercent, locale, 1)}%`;
  const currentAverage =
    latestValue === null
      ? "—"
      : metric === "price"
        ? formatPrice(latestValue, locale)
        : metric === "quantity"
          ? formatQuantity(
              latestValue,
              locale,
              t("status.marketPrices.quantityUnit"),
            )
          : `${formatNumber(latestValue, locale)} ${t("status.marketPrices.priceQuantityUnit")}`;
  const latestPoint = currentPoints.at(-1);
  const sampleCount =
    metric === "price"
      ? (latestPoint?.productCount ?? 0)
      : (latestPoint?.quantityCount ?? 0);
  const chartLabelTranslation =
    metric === "price"
      ? "chartLabel"
      : metric === "quantity"
        ? "quantityChartLabel"
        : "priceQuantityChartLabel";
  const noHistoryTranslation =
    metric === "price" ? "noHistory" : "noQuantityHistory";
  const sampleCountTranslation =
    metric === "price" ? "productsCount" : "quantityCount";

  return (
    <div className="stsPriceChartCard">
      <div className="stsPriceChartHeader">
        <div>
          <p className="stsPriceChartLabel">
            {t(
              metric === "price"
                ? "status.marketPrices.currentAverage"
                : metric === "quantity"
                  ? "status.marketPrices.currentAverageQuantity"
                  : "status.marketPrices.currentAveragePriceQuantity",
            )}
          </p>
          <h3>{area.name}</h3>
          <strong className="stsPriceCurrent">{currentAverage}</strong>
        </div>
        <div
          className="stsPriceChangeLarge"
          data-direction={
            changePercent !== null && changePercent > 0
              ? "up"
              : changePercent !== null && changePercent < 0
                ? "down"
                : "flat"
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
            label={t(`status.marketPrices.${chartLabelTranslation}`)}
            metric={metric}
            quantityUnit={t(
              metric === "priceQuantity"
                ? "status.marketPrices.priceQuantityUnit"
                : "status.marketPrices.quantityUnit",
            )}
          />
        ) : (
          <p className="stsPriceNoPoints">
            {t(`status.marketPrices.${noHistoryTranslation}`)}
          </p>
        )}
      </div>
      <div className="stsPriceChartFooter">
        <span>
          {t(`status.marketPrices.${sampleCountTranslation}`, {
            count: sampleCount,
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
  const [metric, setMetric] = useState<PriceTrendMetric>("price");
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
          <p className="stsPriceLead">
            {t(
              metric === "price"
                ? "status.marketPrices.lead"
                : metric === "quantity"
                  ? "status.marketPrices.quantityLead"
                  : "status.marketPrices.priceQuantityLead",
            )}
          </p>
        </div>
        <div className="stsPriceBadges">
          {import.meta.env.DEV ? (
            <span className="stsPriceDemo">
              {t("status.marketPrices.localPreview")}
            </span>
          ) : null}
          <span className="stsPriceUnit">
            {t(
              metric === "price"
                ? "status.marketPrices.dailyAverage"
                : metric === "quantity"
                  ? "status.marketPrices.dailyQuantityAverage"
                  : "status.marketPrices.dailyPriceQuantityAverage",
            )}
          </span>
        </div>
      </header>

      <div
        className="stsPriceMetric"
        role="group"
        aria-label={t("status.marketPrices.metricFilter")}
      >
        {(["price", "quantity", "priceQuantity"] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={metric === option}
            onClick={() => setMetric(option)}
          >
            {t(`status.marketPrices.${option}Metric`)}
          </button>
        ))}
      </div>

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
            metric={metric}
            locale={locale}
            onSelect={setSelectedSlug}
          />
          <StatusPriceChartCard
            area={selectedArea}
            days={days}
            metric={metric}
            locale={locale}
            generatedAt={data?.generatedAt}
            onDaysChange={setDays}
          />
        </>
      ) : null}
    </section>
  );
}
