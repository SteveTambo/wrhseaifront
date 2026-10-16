import { useState } from "react";
import { Alert, Button } from "@mui/material";
import PanelSkeleton from "../../components/PanelSkeleton/PanelSkeleton";
import { showToast } from "../../lib/toastStore";
import AnalyticsCharts from "./AnalyticsCharts";
import AnalyticsFilters from "./AnalyticsFilters";
import AnalyticsInsights from "./AnalyticsInsights";
import AnalyticsMetrics from "./AnalyticsMetrics";
import { downloadAnalyticsCsv } from "./analyticsCsv";
import type { AnalyticsScope } from "./analyticsTypes";
import { useStoreAnalytics } from "./useStoreAnalytics";
import "./Analytics.scss";

export default function Analytics() {
  const [days, setDays] = useState(30);
  const [scope, setScope] = useState<AnalyticsScope>("ALL");
  const {
    areaTotal,
    data,
    dataKey,
    donut,
    error,
    loading,
    refresh,
    selectionKey,
    storeStartedAt,
  } = useStoreAnalytics(days, scope);

  const handleExport = () => {
    if (!data) return;
    downloadAnalyticsCsv(data, days, scope).catch(() =>
      showToast("Could not export the CSV. Please try again.", "error"),
    );
  };
  const contentReady = !loading && data !== null && dataKey === selectionKey;

  return (
    <section className="analyticsDashboard">
      <div className="analyticsHero">
        <div className="analyticsHeroText">
          <span className="analyticsEyebrow">Sales intelligence</span>
          <h2>Know what is moving.</h2>
          <p>See where your store is selling and how momentum is building.</p>
        </div>
        <AnalyticsFilters
          days={days}
          scope={scope}
          data={data}
          dataKey={dataKey}
          selectionKey={selectionKey}
          loading={loading}
          onDaysChange={setDays}
          onScopeChange={setScope}
          onExport={handleExport}
        />
      </div>

      {error && <Alert severity="error">{error}</Alert>}
      {!contentReady ? (
        <div className="analyticsLoading">
          {loading ? (
            <PanelSkeleton rows={4} />
          ) : error ? (
            <Button variant="outlined" onClick={refresh}>
              Retry analytics
            </Button>
          ) : null}
        </div>
      ) : (
        <div key={`${days}-${scope}`} className="analyticsFilteredContent">
          <AnalyticsCharts
            data={data}
            areaTotal={areaTotal}
            donut={donut}
            storeStartedAt={storeStartedAt}
          >
            <AnalyticsMetrics data={data} />
          </AnalyticsCharts>
          <AnalyticsInsights data={data} />
        </div>
      )}
    </section>
  );
}
