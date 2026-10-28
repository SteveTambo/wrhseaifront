import type { ReactNode } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { formatDate, money } from "./analyticsFormatting";
import type { AnalyticsAreaShare, AnalyticsData } from "./analyticsTypes";

interface StoreTimelineProps {
  startedAt: string | null;
}

function StoreTimeline({ startedAt }: StoreTimelineProps) {
  const { t } = useTranslation();
  const now = new Date();
  const start = startedAt ? new Date(startedAt) : null;
  const elapsedDays = start
    ? Math.max(0, Math.floor((now.getTime() - start.getTime()) / 86400000))
    : null;

  return (
    <div
      className="analyticsTimeline"
      aria-label={t("merchant.analyticsCharts.storeTimeline")}
    >
      <div className="analyticsTimelineHeader">
        <div>
          <span className="analyticsKicker">
            {t("merchant.analyticsCharts.storeJourney")}
          </span>
          <h3>{t("merchant.analyticsCharts.fromOpeningDayToToday")}</h3>
        </div>
        <strong>
          {elapsedDays === null
            ? t("merchant.analyticsCharts.startDateUnavailable")
            : `${elapsedDays} ${elapsedDays === 1 ? "day" : "days"} live`}
        </strong>
      </div>
      <div className="analyticsTimelineRail" aria-hidden="true">
        <span className="analyticsTimelineFill" />
        <span className="analyticsTimelineNode analyticsTimelineNode--start" />
        <span className="analyticsTimelineNode analyticsTimelineNode--now">
          <i />
        </span>
      </div>
      <div className="analyticsTimelineLabels">
        <span>
          <b>{t("merchant.analyticsCharts.opened")}</b>
          {start
            ? formatDate(start)
            : t("merchant.analyticsCharts.notAvailable")}
        </span>
        <span>
          <b>{t("merchant.analyticsCharts.today")}</b>
          {formatDate(now)}
        </span>
      </div>
    </div>
  );
}

type TimelineEntry = NonNullable<AnalyticsData["timeline"]>[number];

function maxOf(values: number[]): number {
  return Math.max(...values, 1);
}

function TrendChart({ timeline }: { timeline: TimelineEntry[] }) {
  const { t } = useTranslation();
  const width = 760;
  const height = 220;
  const padding = { top: 18, right: 18, bottom: 34, left: 42 };
  const values = timeline.map((entry) => Number(entry.sales) || 0);
  const max = maxOf(values);
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const points = values.map((value, index) => {
    const x =
      padding.left + (index / Math.max(values.length - 1, 1)) * plotWidth;
    const y = padding.top + plotHeight - (value / max) * plotHeight;
    return `${x},${y}`;
  });
  const areaPoints = [
    `${padding.left},${height - padding.bottom}`,
    ...points,
    `${padding.left + plotWidth},${height - padding.bottom}`,
  ].join(" ");
  const labelIndexes =
    values.length <= 7
      ? values.map((_, index) => index)
      : [0, Math.floor((values.length - 1) / 2), values.length - 1];

  return (
    <div className="analyticsTrendChart">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={t("merchant.analyticsCharts.salesTrend")}
      >
        {[0, 0.5, 1].map((ratio) => {
          const y = padding.top + plotHeight * ratio;
          return (
            <g key={ratio}>
              <line
                x1={padding.left}
                x2={width - padding.right}
                y1={y}
                y2={y}
                className="analyticsGridLine"
              />
              <text
                x={padding.left - 9}
                y={y + 4}
                textAnchor="end"
                className="analyticsAxisLabel"
              >
                {money(max * (1 - ratio))}
              </text>
            </g>
          );
        })}
        <polygon points={areaPoints} className="analyticsTrendFill" />
        <polyline points={points.join(" ")} className="analyticsTrendLine" />
        {labelIndexes.map((index) => {
          const [x] = (points[index] || "0,0").split(",");
          return (
            <text
              key={index}
              x={x}
              y={height - 10}
              textAnchor="middle"
              className="analyticsAxisLabel"
            >
              {timeline[index]?.date.slice(5)}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

interface AnalyticsChartsProps {
  data: AnalyticsData;
  areaTotal: number;
  donut: AnalyticsAreaShare[];
  storeStartedAt: string | null;
  children?: ReactNode;
}

function MarketplaceSalesChart({
  donut,
  areaTotal,
}: Pick<AnalyticsChartsProps, "donut" | "areaTotal">) {
  const { t } = useTranslation();
  return (
    <div className="analyticsPanel analyticsPanel--mix">
      <div className="analyticsPanelHeading">
        <div>
          <span className="analyticsKicker">
            {t("merchant.analyticsCharts.marketplaceMix")}
          </span>
          <h3>{t("merchant.analyticsCharts.salesByMarketplaceArea")}</h3>
        </div>
      </div>
      {donut.length ? (
        <div className="analyticsDonutLayout">
          <div className="analyticsDonut">
            <svg
              className="analyticsDonutChart"
              viewBox="0 0 100 100"
              aria-hidden="true"
            >
              {donut
                .filter((item) => item.share > 0)
                .map((item, index, visibleAreas) => {
                  const circumference = 2 * Math.PI * 38;
                  const length = (circumference * item.share) / 100;
                  const precedingShare = visibleAreas
                    .slice(0, index)
                    .reduce((total, segment) => total + segment.share, 0);
                  return (
                    <circle
                      key={item.slug}
                      cx="50"
                      cy="50"
                      r="38"
                      fill="none"
                      stroke={item.color}
                      strokeWidth="20"
                      strokeDasharray={`${length} ${circumference - length}`}
                      strokeDashoffset={(-circumference * precedingShare) / 100}
                      transform="rotate(-90 50 50)"
                    />
                  );
                })}
            </svg>
            <div>
              <strong>{money(areaTotal)}</strong>
              <span>{t("merchant.analyticsCharts.total")}</span>
            </div>
          </div>
          <div className="analyticsLegend">
            {donut.map((item) => (
              <div className="analyticsLegendItem" key={item.slug}>
                <svg
                  className="analyticsLegendDot"
                  viewBox="0 0 8 8"
                  aria-hidden="true"
                >
                  <circle cx="4" cy="4" r="4" fill={item.color} />
                </svg>
                <span>{item.name}</span>
                <strong>{item.share}%</strong>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="analyticsEmpty">
          {t("merchant.analyticsCharts.marketplaceAreaSalesWillAppear")}
        </p>
      )}
    </div>
  );
}

function AreaLeaderboard({ donut }: { donut: AnalyticsAreaShare[] }) {
  const { t } = useTranslation();
  return (
    <div className="analyticsPanel">
      <div className="analyticsPanelHeading">
        <div>
          <span className="analyticsKicker">
            {t("merchant.analyticsCharts.rankedPerformance")}
          </span>
          <h3>{t("merchant.analyticsCharts.marketplaceAreaLeaderboard")}</h3>
        </div>
        <span className="analyticsPeriod">
          {t("merchant.analyticsCharts.salesShare")}
        </span>
      </div>
      {donut.length ? (
        donut.map((area) => (
          <div className="analyticsBarRow" key={area.slug}>
            <div className="analyticsBarLabel">
              <span>{area.name}</span>
              <strong>{money(area.sales)}</strong>
            </div>
            <div className="analyticsBarTrack">
              <svg
                viewBox="0 0 100 10"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <rect
                  width={Math.max(area.share, 1)}
                  height="10"
                  rx="5"
                  fill={area.color}
                />
              </svg>
            </div>
            <div className="analyticsBarMeta">
              {Math.round(area.units)} {t("merchant.analyticsCharts.units")}{" "}
              {area.orders} orders
            </div>
          </div>
        ))
      ) : (
        <p className="analyticsEmpty">
          {t("merchant.analyticsCharts.noMarketplaceAreaSalesTo")}
        </p>
      )}
    </div>
  );
}

export default function AnalyticsCharts({
  data,
  areaTotal,
  donut,
  storeStartedAt,
  children,
}: AnalyticsChartsProps) {
  const { t } = useTranslation();
  return (
    <>
      <StoreTimeline startedAt={storeStartedAt} />
      {children}
      <div className="analyticsMainGrid">
        <div className="analyticsPanel">
          <div className="analyticsPanelHeading">
            <div>
              <span className="analyticsKicker">
                {t("merchant.analyticsCharts.dailyPulse")}
              </span>
              <h3>{t("merchant.analyticsCharts.salesOverTime")}</h3>
            </div>
            <span className="analyticsPeriod">
              {data.range.from} to {data.range.to}
            </span>
          </div>
          <TrendChart timeline={data.timeline || []} />
        </div>
        <MarketplaceSalesChart donut={donut} areaTotal={areaTotal} />
      </div>
      <AreaLeaderboard donut={donut} />
    </>
  );
}
