import { writeClient, withAccount } from "./storeApiClient";

export async function fetchAnalyticsSummary(days = 30, scope = "ALL") {
  const { data } = await writeClient.get("/analytics/summary", {
    ...withAccount,
    params: { days, scope },
  });
  return data.data;
}
