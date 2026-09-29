// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { useQuery } from "@tanstack/react-query";
import {
  fetchMyTickets,
  fetchTicketEvents,
  fetchTicketAdmitters,
} from "../../../api/storeApi";

export function useTicketReferenceData() {
  return useQuery({
    queryKey: ["ticket-reference-data"],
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
    queryKey: ["merchant-tickets", params],
    queryFn: () => fetchMyTickets(params),
    retry: false,
  });
}
