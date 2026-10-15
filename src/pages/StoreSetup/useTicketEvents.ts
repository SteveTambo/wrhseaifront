import { useEffect, useMemo, useState } from "react";
import { fetchTicketAdmitters, fetchTicketEvents } from "../../api/storeApi";
import { localStore } from "../../lib/safeStorage";

type TicketEvent = Awaited<ReturnType<typeof fetchTicketEvents>>[number];
type TicketAdmitter = Awaited<ReturnType<typeof fetchTicketAdmitters>>[number];

/** @param {string} tenantSlug */
const eventFilterKey = (tenantSlug: string) =>
  `wrhse_ticket_event_filter_${tenantSlug}`;

/** @param {{ tenantSlug: string, teamTenantSlug: string|undefined }} options */
export default function useTicketEvents({
  tenantSlug,
  teamTenantSlug,
}: {
  tenantSlug: string;
  teamTenantSlug: string | undefined;
}) {
  const [events, setEvents] = useState<TicketEvent[]>([]);
  const [eventFilter, setEventFilter] = useState(
    () => localStore.get(eventFilterKey(tenantSlug), "ALL") || "ALL",
  );
  const [admitters, setAdmitters] = useState<TicketAdmitter[]>([]);

  useEffect(() => {
    fetchTicketEvents(teamTenantSlug)
      .then((list) => {
        setEvents(list);
        const saved = localStore.get(eventFilterKey(tenantSlug), "ALL");
        if (
          saved !== "ALL" &&
          !list.some((event) => String(event.productId) === String(saved))
        ) {
          setEventFilter("ALL");
          localStore.set(eventFilterKey(tenantSlug), "ALL");
        }
      })
      .catch(() => {});
    Promise.resolve(fetchTicketAdmitters?.(teamTenantSlug))
      .then(setAdmitters)
      .catch(() => setAdmitters([]));
  }, [tenantSlug, teamTenantSlug]);

  const selectedEventTitle = useMemo(
    () =>
      events.find((event) => String(event.productId) === String(eventFilter))
        ?.productTitle,
    [events, eventFilter],
  );

  /** @param {string} value */
  const handleEventFilterChange = (value: string) => {
    setEventFilter(value);
    localStore.set(eventFilterKey(tenantSlug), value);
  };

  return {
    events,
    eventFilter,
    setEventFilter,
    admitters,
    selectedEventTitle,
    handleEventFilterChange,
  };
}
