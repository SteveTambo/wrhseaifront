// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { useQuery } from "@tanstack/react-query";
import { useAccountQueryKey } from "../../../lib/accountQueryScope";
import {
  fetchMyTickets,
  fetchTicketEvents,
  fetchTicketAdmitters,
} from "../../../api/storeApi";

export function useTicketReferenceData() {
  return useQuery({
    queryKey: useAccountQueryKey(["ticket-reference-data"]),
    queryFn: async () => {
      const [events, admitters] = await Promise.all([
        fetchTicketEvents().catch(() => []),
        Promise.resolve(fetchTicketAdmitters?.()).catch(() => []),
      ]);
      return { events, admitters };
    },
    retry: false,
  });
}

export function useTicketsPageData(params) {
  return useQuery({
    queryKey: useAccountQueryKey(["merchant-tickets", params]),
    queryFn: () => fetchMyTickets(params),
    retry: false,
  });
}
