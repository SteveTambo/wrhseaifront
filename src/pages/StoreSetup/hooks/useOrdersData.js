// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { useQuery } from "@tanstack/react-query";
import { fetchMyOrders } from "../../../api/storeApi";

export const merchantOrdersKey = (params) => ["merchant-orders", params];

export function useOrdersPageData(params) {
  return useQuery({
    queryKey: merchantOrdersKey(params),
    queryFn: ({ signal }) => fetchMyOrders(params, { signal }),
    // Keep the previous page visible while the next page/filter is fetched;
    // this removes the loading flash from routine merchant navigation.
    placeholderData: (previous) => previous,
  });
}
