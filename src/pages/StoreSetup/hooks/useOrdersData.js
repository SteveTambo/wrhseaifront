// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { useQuery } from "@tanstack/react-query";
import { useAccountQueryKey } from "../../../lib/accountQueryScope";
import { fetchMyOrders } from "../../../api/storeApi";

export const merchantOrdersKey = (params) => ["merchant-orders", params];

export function useOrdersPageData(params) {
  const queryKey = useAccountQueryKey(merchantOrdersKey(params));
  return useQuery({
    queryKey,
    queryFn: ({ signal }) => fetchMyOrders(params, { signal }),
    // Keep the previous page visible while the next page/filter is fetched;
    // this removes the loading flash from routine merchant navigation.
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey.at(-1)?.accountId === queryKey.at(-1)?.accountId
        ? previous
        : undefined,
  });
}
