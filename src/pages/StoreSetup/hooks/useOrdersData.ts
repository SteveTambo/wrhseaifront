import { useQuery } from "@tanstack/react-query";
import { fetchMyOrders } from "../../../api/storeApi";
import type { OrderQuery } from "../../../api/requestTypes";
import { useAccountQueryKey } from "../../../lib/accountQueryScope";

export const merchantOrdersKey = (params: OrderQuery) => [
  "merchant-orders",
  params,
];

export function useOrdersPageData(params: OrderQuery) {
  const queryKey = useAccountQueryKey(merchantOrdersKey(params));
  return useQuery({
    queryKey,
    queryFn: ({ signal }) => fetchMyOrders(params, { signal }),
    // Keep the previous page visible while the next page/filter is fetched;
    // this removes the loading flash from routine merchant navigation.
    placeholderData: (previous, previousQuery) => {
      const previousKey = previousQuery?.queryKey;
      const accountId = (key: readonly unknown[]) => {
        const last = key.at(-1);
        return last && typeof last === "object"
          ? (last as { accountId?: unknown }).accountId
          : undefined;
      };
      return accountId(previousKey ?? []) === accountId(queryKey)
        ? previous
        : undefined;
    },
  });
}
