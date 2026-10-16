import type { ReactNode } from "react";
import { formatDate, money } from "./analyticsFormatting";
import type { AnalyticsAreaShare, AnalyticsData } from "./analyticsTypes";

interface StoreTimelineProps {
  startedAt: string | null;
}

function StoreTimeline({ startedAt }: StoreTimelineProps) {
  const now = new Date();
  const start = startedAt ? new Date(startedAt) : null;
  const elapsedDays = start
    ? Math.max(0, Math.floor((now.getTime() - start.getTime()) / 86400000))
    : null;

  return (
    <div className="analyticsTimeline" aria-label="Store timeline">
      <div className="analyticsTimelineHeader">
        <div>
          <span className="analyticsKicker">Store journey</span>
          <h3>From opening day to today</h3>
        </div>
        <strong>
          {elapsedDays === null
            ? "Start date unavailable"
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
          <b>Opened</b>
          {start ? formatDate(start) : "Not available"}
        </span>
        <span>
          <b>Today</b>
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
        aria-label="Sales trend"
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
  return (
    <div className="analyticsPanel analyticsPanel--mix">
      <div className="analyticsPanelHeading">
        <div>
          <span className="analyticsKicker">Marketplace mix</span>
          <h3>Sales by marketplace area</h3>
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
              {donut.reduce<ReactNode[]>((segments, item, index) => {
                const circumference = 2 * Math.PI * 38;
                const length = (circumference * item.share) / 100;
                const precedingShare = donut
                  .slice(0, index)
                  .reduce((total, segment) => total + segment.share, 0);
                segments.push(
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
                  />,
                );
                return segments;
              }, [])}
            </svg>
            <div>
              <strong>{money(areaTotal)}</strong>
              <span>Total</span>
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
                <strong>{Math.round(item.share)}%</strong>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="analyticsEmpty">
          Marketplace-area sales will appear here after your first order.
        </p>
      )}
    </div>
  );
}

function AreaLeaderboard({ donut }: { donut: AnalyticsAreaShare[] }) {
  return (
    <div className="analyticsPanel analyticsPanel--bars">
      <div className="analyticsPanelHeading">
        <div>
          <span className="analyticsKicker">Ranked performance</span>
          <h3>Marketplace-area leaderboard</h3>
        </div>
        <span className="analyticsPeriod">Sales share</span>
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
              {Math.round(area.units)} units · {area.orders} orders
            </div>
          </div>
        ))
      ) : (
        <p className="analyticsEmpty">No marketplace-area sales to rank yet.</p>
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
  return (
    <>
      <StoreTimeline startedAt={storeStartedAt} />
      {children}
      <div className="analyticsMainGrid">
        <div className="analyticsPanel analyticsPanel--trend">
          <div className="analyticsPanelHeading">
            <div>
              <span className="analyticsKicker">Daily pulse</span>
              <h3>Sales over time</h3>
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
