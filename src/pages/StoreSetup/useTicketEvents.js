import { useEffect, useMemo, useState } from "react";
import { fetchTicketAdmitters, fetchTicketEvents } from "../../api/storeApi";
import { localStore } from "../../lib/safeStorage";

/** @typedef {Awaited<ReturnType<typeof fetchTicketEvents>>[number]} TicketEvent */
/** @typedef {Awaited<ReturnType<typeof fetchTicketAdmitters>>[number]} TicketAdmitter */

/** @param {string} tenantSlug */
const eventFilterKey = (tenantSlug) =>
  `wrhse_ticket_event_filter_${tenantSlug}`;

/** @param {{ tenantSlug: string, teamTenantSlug: string|undefined }} options */
export default function useTicketEvents({ tenantSlug, teamTenantSlug }) {
  const [events, setEvents] = useState(/** @type {TicketEvent[]} */ ([]));
  const [eventFilter, setEventFilter] = useState(
    () => localStore.get(eventFilterKey(tenantSlug), "ALL") || "ALL",
  );
  const [admitters, setAdmitters] = useState(
    /** @type {TicketAdmitter[]} */ ([]),
  );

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
  const handleEventFilterChange = (value) => {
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
