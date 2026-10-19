import type { AnalyticsScope, AnalyticsData } from "./analyticsTypes";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { RANGE_OPTIONS, SCOPE_OPTIONS } from "./analyticsConstants";

interface AnalyticsFiltersProps {
  days: number;
  scope: AnalyticsScope;
  data: AnalyticsData | null;
  dataKey: string | null;
  selectionKey: string;
  loading: boolean;
  onDaysChange: (days: number) => void;
  onScopeChange: (scope: AnalyticsScope) => void;
  onExport: () => void;
}

export default function AnalyticsFilters({
  days,
  scope,
  data,
  dataKey,
  selectionKey,
  loading,
  onDaysChange,
  onScopeChange,
  onExport,
}: AnalyticsFiltersProps) {
  const { t } = useTranslation();
  return (
    <>
      <div className="analyticsControls">
        <div
          className="analyticsRange"
          role="group"
          aria-label={t("merchant.analyticsFilters.analyticsDateRange")}
        >
          {RANGE_OPTIONS.map((option) => (
            <button
              type="button"
              key={option.days}
              className={days === option.days ? "is-active" : ""}
              onClick={() => onDaysChange(option.days)}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div
          className="analyticsRange analyticsScopeRange"
          role="group"
          aria-label={t("merchant.analyticsFilters.salesScope")}
        >
          {SCOPE_OPTIONS.map((option) => (
            <button
              type="button"
              key={option.value}
              className={scope === option.value ? "is-active" : ""}
              onClick={() => onScopeChange(option.value)}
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
        onClick={onExport}
      >
        {t("merchant.analyticsFilters.exportCsv")}
      </button>
    </>
  );
}
