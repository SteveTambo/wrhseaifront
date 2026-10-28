import { useEffect, useMemo, useState } from "react";
import { fetchAnalyticsSummary } from "../../api/storeApi";
import { fetchMyStoreProfile } from "../../api/storeProfileApi";
import { useAccountScope } from "../../lib/accountQueryScope";
import { apiErrorMessage } from "../../lib/apiErrorMessage";
import { fetchShared } from "../../lib/sharedFetch";
import { AREA_COLORS } from "./analyticsConstants";
import { roundedShares } from "./analyticsShares";
import type {
  AnalyticsAreaShare,
  AnalyticsData,
  AnalyticsScope,
} from "./analyticsTypes";

export function useStoreAnalytics(days: number, scope: AnalyticsScope) {
  const accountScope = useAccountScope();
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [dataKey, setDataKey] = useState<string | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [storeStartedAt, setStoreStartedAt] = useState<string | null>(null);
  const selectionKey = `${days}:${scope}`;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchAnalyticsSummary(days, scope)
      .then((summary) => {
        if (active) {
          setData(summary as unknown as AnalyticsData);
          setDataKey(selectionKey);
        }
      })
      .catch((caught: unknown) => {
        if (active)
          setError(apiErrorMessage(caught, "Could not load analytics."));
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
        const createdAt = store?.createdAt;
        if (active)
          setStoreStartedAt(typeof createdAt === "string" ? createdAt : null);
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
  const donut = useMemo<AnalyticsAreaShare[]>(() => {
    const areas = data?.areas || [];
    const shares = roundedShares(areas.map((area) => Number(area.sales) || 0));
    return areas.map((area, index) => ({
      ...area,
      share: shares[index],
      color: AREA_COLORS[index % AREA_COLORS.length],
    }));
  }, [data]);

  return {
    areaTotal,
    data,
    dataKey,
    donut,
    error,
    loading,
    refresh: () => setRefresh((value) => value + 1),
    selectionKey,
    storeStartedAt,
  };
}
