import { useState } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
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
  const { t } = useTranslation();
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
      showToast(t("merchant.analytics.couldNotExportTheCsv"), "error"),
    );
  };
  const contentReady = !loading && data !== null && dataKey === selectionKey;

  return (
    <section className="analyticsDashboard">
      <div className="analyticsHero">
        <div className="analyticsHeroText">
          <span className="analyticsEyebrow">
            {t("merchant.analytics.salesIntelligence")}
          </span>
          <h2>{t("merchant.analytics.knowWhatIsMoving")}</h2>
          <p>{t("merchant.analytics.seeWhereYourStoreIs")}</p>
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
              {t("merchant.analytics.retryAnalytics")}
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
