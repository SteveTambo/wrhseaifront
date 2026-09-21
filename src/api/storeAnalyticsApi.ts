import { writeClient, withAccount } from "./storeApiClient";
import { analyticsSummarySchema } from "./storeOperationsSchemas";

export async function fetchAnalyticsSummary(
  days = 30,
  scope: "ALL" | "LOCAL" | "GLOBAL" = "ALL",
) {
  const { data } = await writeClient.get("/analytics/summary", {
    ...withAccount,
    params: { days, scope },
  });
  return analyticsSummarySchema.parse(data.data);
}
