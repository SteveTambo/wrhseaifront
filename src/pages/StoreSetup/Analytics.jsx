// @ts-nocheck
import React, { useEffect, useMemo, useState } from "react";
import { Alert, Button } from "@mui/material";
import PanelSkeleton from "../../components/PanelSkeleton/PanelSkeleton";
import { fetchAnalyticsSummary } from "../../api/storeApi";
import { fetchMyStoreProfile } from "../../api/storeProfileApi";
import { useAccountScope } from "../../lib/accountQueryScope";
import { fetchShared } from "../../lib/sharedFetch";
import { formatUsdc } from "../../lib/money";
import { saveTextFile } from "../../lib/saveTextFile";
import { showToast } from "../../lib/toastStore";
import "./Analytics.scss";

const RANGE_OPTIONS = [
  { days: 7, label: "7 days" },
  { days: 30, label: "30 days" },
  { days: 90, label: "90 days" },
];

const SCOPE_OPTIONS = [
  { value: "ALL", label: "All sales" },
  { value: "LOCAL", label: "Local" },
  { value: "GLOBAL", label: "Global" },
];

const AREA_COLORS = [
  "#f05a47",
  "#f0a23b",
  "#168b68",
  "#2f6f91",
  "#7d5ca6",
  "#c25b83",
];

function money(value) {
  return `$${formatUsdc(Number(value) || 0)}`;
}

function maxOf(values) {
  return Math.max(...values, 1);
}

const DATE_FORMAT = new Intl.DateTimeFormat(undefined, {
  month: "short",
  day: "numeric",
  year: "numeric",
});

function formatDate(value) {
  return DATE_FORMAT.format(value);
}

function changeLabel(current, previous) {
  const currentValue = Number(current) || 0;
  const previousValue = Number(previous) || 0;
  if (!previousValue) {
    return currentValue ? "New in this period" : "No activity yet";
  }
  const percent = Math.round(
    ((currentValue - previousValue) / previousValue) * 100,
  );
  if (!percent) return "Even with prior period";
  return `${percent > 0 ? "+" : ""}${percent}% vs prior period`;
}

function downloadCsv(data, days, scope) {
  const csvCell = (value) => {
    const text = String(value ?? "");
    const safe =
      typeof value === "string" && /^[\s]*[=+\-@]/.test(text)
        ? `'${text}`
        : text;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  const rows = [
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

function StoreTimeline({ startedAt }) {
  const now = new Date();
  const start = startedAt ? new Date(startedAt) : null;
  const elapsedDays = start
    ? Math.max(0, Math.floor((now - start) / 86400000))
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

function TrendChart({ timeline }) {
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
          const [x] = points[index].split(",");
          return (
            <text
              key={index}
              x={x}
              y={height - 10}
              textAnchor="middle"
              className="analyticsAxisLabel"
            >
              {timeline[index].date.slice(5)}
            </text>
          );
        })}
      </svg>
    </div>
  );
}

const Analytics = () => {
  const accountScope = useAccountScope();
  const [days, setDays] = useState(30);
  const [scope, setScope] = useState("ALL");
  const [data, setData] = useState(null);
  const [dataKey, setDataKey] = useState(null);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [storeStartedAt, setStoreStartedAt] = useState(null);
  const selectionKey = `${days}:${scope}`;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchAnalyticsSummary(days, scope)
      .then((summary) => {
        if (active) {
          setData(summary);
          setDataKey(selectionKey);
        }
      })
      .catch((err) => {
        // Not err.message: for a failed request that is axios's own
        // "Request failed with status code 500", not something to show.
        if (active)
          setError(err?.response?.data?.message || "Could not load analytics.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [days, scope, refresh, selectionKey]);

  useEffect(() => {
    let active = true;
    fetchShared(accountScope, "my-store", () => fetchMyStoreProfile())
      .then((store) => {
        if (active) setStoreStartedAt(store?.createdAt || null);
      })
      .catch(() => {
        if (active) setStoreStartedAt(null);
      });
    return () => {
      active = false;
    };
  }, [accountScope]);

  const areaTotal = useMemo(
    () =>
      (data?.areas || []).reduce(
        (total, area) => total + Number(area.sales || 0),
        0,
      ),
    [data],
  );
  const donut = useMemo(() => {
    return (data?.areas || []).map((area, index) => {
      const share = areaTotal ? (Number(area.sales || 0) / areaTotal) * 100 : 0;
      return {
        ...area,
        share,
        color: AREA_COLORS[index % AREA_COLORS.length],
      };
    });
  }, [areaTotal, data]);
  const comparison = data?.comparison?.previous || {};
  const averageOrderValue = data?.summary?.orders
    ? Number(data.summary.sales || 0) / Number(data.summary.orders)
    : 0;

  return (
    <section className="analyticsDashboard">
      <div className="analyticsHero">
        <div className="analyticsHeroText">
          <span className="analyticsEyebrow">Sales intelligence</span>
          <h2>Know what is moving.</h2>
          <p>See where your store is selling and how momentum is building.</p>
        </div>
        <div className="analyticsControls">
          <div
            className="analyticsRange"
            role="group"
            aria-label="Analytics date range"
          >
            {RANGE_OPTIONS.map((option) => (
              <button
                type="button"
                key={option.days}
                className={days === option.days ? "is-active" : ""}
                onClick={() => setDays(option.days)}
              >
                {option.label}
              </button>
            ))}
          </div>
          <div
            className="analyticsRange analyticsScopeRange"
            role="group"
            aria-label="Sales scope"
          >
            {SCOPE_OPTIONS.map((option) => (
              <button
                type="button"
                key={option.value}
                className={scope === option.value ? "is-active" : ""}
                onClick={() => setScope(option.value)}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
        <button
          type="button"
          className="analyticsExport"
          disabled={!data || dataKey !== selectionKey || loading}
          onClick={() =>
            downloadCsv(data, days, scope).catch(() =>
              showToast("Could not export the CSV. Please try again.", "error"),
            )
          }
        >
          Export CSV
        </button>
      </div>

      {error && <Alert severity="error">{error}</Alert>}
      {loading || dataKey !== selectionKey ? (
        <div className="analyticsLoading">
          {loading ? (
            <PanelSkeleton rows={4} />
          ) : error ? (
            <Button
              variant="outlined"
              onClick={() => setRefresh((value) => value + 1)}
            >
              Retry analytics
            </Button>
          ) : null}
        </div>
      ) : (
        <div key={`${days}-${scope}`} className="analyticsFilteredContent">
          <StoreTimeline startedAt={storeStartedAt} />
          <div className="analyticsStatGrid">
            <div className="analyticsStat analyticsStat--accent">
              <span>Net sales</span>
              <strong>{money(data?.summary.sales)}</strong>
              {Number(data?.summary.refunds || 0) > 0 && (
                <small>
                  Net sales · {money(data.summary.refunds)} refunded from{" "}
                  {money(data.summary.grossSales)} gross
                </small>
              )}
              <small>
                {changeLabel(data?.summary.sales, comparison.sales)}
              </small>
            </div>
            <div className="analyticsStat">
              <span>Orders</span>
              <strong>{data?.summary.orders || 0}</strong>
              <small>
                {changeLabel(data?.summary.orders, comparison.orders)}
              </small>
            </div>
            <div className="analyticsStat">
              <span>Units moved</span>
              <strong>{Math.round(data?.summary.units || 0)}</strong>
              <small>
                {changeLabel(data?.summary.units, comparison.units)}
              </small>
            </div>
          </div>

          <div className="analyticsMainGrid">
            <div className="analyticsPanel analyticsPanel--trend">
              <div className="analyticsPanelHeading">
                <div>
                  <span className="analyticsKicker">Daily pulse</span>
                  <h3>Sales over time</h3>
                </div>
                <span className="analyticsPeriod">
                  {data?.range.from} to {data?.range.to}
                </span>
              </div>
              <TrendChart timeline={data?.timeline || []} />
            </div>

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
                      {donut.reduce((segments, item, index) => {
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
                            strokeDashoffset={
                              (-circumference * precedingShare) / 100
                            }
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
                  Marketplace-area sales will appear here after your first
                  order.
                </p>
              )}
            </div>
          </div>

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
              <p className="analyticsEmpty">
                No marketplace-area sales to rank yet.
              </p>
            )}
          </div>

          <div className="analyticsInsightGrid">
            <div className="analyticsPanel">
              <div className="analyticsPanelHeading">
                <div>
                  <span className="analyticsKicker">Basket health</span>
                  <h3>Average order value</h3>
                </div>
                <span className="analyticsPeriod">Selected period</span>
              </div>
              <strong className="analyticsInsightValue">
                {money(averageOrderValue)}
              </strong>
              <div className="analyticsInsightMeta">
                <span>{data?.summary.orders || 0} paid orders</span>
              </div>
            </div>

            <div className="analyticsPanel">
              <div className="analyticsPanelHeading">
                <div>
                  <span className="analyticsKicker">Best sellers</span>
                  <h3>Top products</h3>
                </div>
                <span className="analyticsPeriod">By sales</span>
              </div>
              {(data?.products || []).length ? (
                <div className="analyticsCompactList">
                  {data.products.map((product) => (
                    <div
                      key={product.productId || product.title}
                      className="analyticsCompactRow"
                    >
                      <span>{product.title}</span>
                      <strong>{money(product.sales)}</strong>
                      <small>{Math.round(product.units)} units</small>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="analyticsEmpty">
                  Top products will appear after your first sale.
                </p>
              )}
            </div>
          </div>

          <div className="analyticsInsightGrid">
            <div className="analyticsPanel">
              <div className="analyticsPanelHeading">
                <div>
                  <span className="analyticsKicker">Community support</span>
                  <h3>Donations received</h3>
                </div>
                <span className="analyticsPeriod">Store-wide</span>
              </div>
              <strong className="analyticsInsightValue">
                {money(data?.donations?.amount)}
              </strong>
              <div className="analyticsInsightMeta">
                <span>{data?.donations?.count || 0} donations</span>
                <span>{money(data?.donations?.average)} average</span>
              </div>
            </div>

            <div className="analyticsPanel">
              <div className="analyticsPanelHeading">
                <div>
                  <span className="analyticsKicker">Checkout preference</span>
                  <h3>Payment mix</h3>
                </div>
                <span className="analyticsPeriod">Sales only</span>
              </div>
              {(data?.payments || []).length ? (
                <div className="analyticsCompactList">
                  {data.payments.map((payment) => (
                    <div key={payment.method} className="analyticsCompactRow">
                      <span>{payment.method}</span>
                      <strong>{money(payment.sales)}</strong>
                      <small>{payment.orders} orders</small>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="analyticsEmpty">
                  Payment preferences will appear after your first sale.
                </p>
              )}
            </div>
          </div>

          <div className="analyticsPanel">
            <div className="analyticsPanelHeading">
              <div>
                <span className="analyticsKicker">Event operations</span>
                <h3>Ticket performance</h3>
              </div>
              <span className="analyticsPeriod">
                Tickets sold in this period
              </span>
            </div>
            {(data?.events || []).length ? (
              <div className="analyticsCompactList">
                {data.events.map((event) => {
                  const admittedRate = event.sold
                    ? Math.round((event.redeemed / event.sold) * 100)
                    : 0;
                  return (
                    <div key={event.productId} className="analyticsEventRow">
                      <div>
                        <strong>
                          {event.title || `Event #${event.productId}`}
                        </strong>
                        <small>
                          {event.eventDate
                            ? formatDate(new Date(event.eventDate))
                            : "Date unavailable"}
                        </small>
                      </div>
                      <div>
                        <strong>{event.sold}</strong>
                        <small>sold</small>
                      </div>
                      <div>
                        <strong>{event.redeemed}</strong>
                        <small>admitted · {admittedRate}%</small>
                      </div>
                      <div>
                        <strong>{event.valid}</strong>
                        <small>valid</small>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="analyticsEmpty">
                Ticket performance will appear after tickets are sold.
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
};

export default Analytics;
