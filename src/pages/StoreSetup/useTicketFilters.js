import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  fetchMyTickets,
  fetchTicketEvents,
  fetchTicketAdmitters,
} from "../../api/storeApi";
import { localStore } from "../../lib/safeStorage";

const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 350;
/** @typedef {Awaited<ReturnType<typeof fetchTicketEvents>>[number]} TicketEvent */
/** @typedef {Awaited<ReturnType<typeof fetchTicketAdmitters>>[number]} TicketAdmitter */
/** @typedef {Awaited<ReturnType<typeof fetchMyTickets>>["tickets"][number]} Ticket */
/** @param {string} tenantSlug */
const eventFilterKey = (tenantSlug) =>
  `wrhse_ticket_event_filter_${tenantSlug}`;

/** @param {{ tenantSlug: string, teamTenantSlug: string|undefined, archived: boolean }} options */
export default function useTicketFilters({
  tenantSlug,
  teamTenantSlug,
  archived,
}) {
  const [tickets, setTickets] = useState(/** @type {Ticket[]|null} */ (null));
  const [totalCount, setTotalCount] = useState(0);
  const [error, setError] = useState(/** @type {string|null} */ (null));
  const [loadError, setLoadError] = useState(/** @type {string|null} */ (null));
  const [filter, setFilter] = useState("ALL");
  const [stageFilter, setStageFilter] = useState("ALL");
  const [admittedByFilter, setAdmittedByFilter] = useState("ALL");
  const [admitters, setAdmitters] = useState(
    /** @type {TicketAdmitter[]} */ ([]),
  );
  const [filterRequest, setFilterRequest] = useState(0);
  const [isFiltering, setIsFiltering] = useState(false);
  const [appliedFilters, setAppliedFilters] = useState({
    filter: "ALL",
    eventFilter: "ALL",
    stageFilter: "ALL",
    admittedByFilter: "ALL",
  });
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [events, setEvents] = useState(/** @type {TicketEvent[]} */ ([]));
  const [eventFilter, setEventFilter] = useState(
    () => localStore.get(eventFilterKey(tenantSlug), "ALL") || "ALL",
  );
  const loadRequestRef = useRef(0);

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

  useEffect(() => {
    const next = searchInput.trim();
    if (next === search) return undefined;
    const timer = setTimeout(() => {
      setSearch(next);
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput, search]);

  const load = useCallback(() => {
    const requestId = ++loadRequestRef.current;
    const isCurrent = () => requestId === loadRequestRef.current;
    setError(null);
    setLoadError(null);
    setIsFiltering(true);
    fetchMyTickets({
      teamTenantSlug,
      archived,
      status:
        appliedFilters.filter === "ALL"
          ? undefined
          : /** @type {"VALID"|"REDEEMED"} */ (appliedFilters.filter),
      productId:
        appliedFilters.eventFilter === "ALL"
          ? undefined
          : appliedFilters.eventFilter,
      eventStage:
        appliedFilters.stageFilter === "ALL"
          ? undefined
          : /** @type {any} */ (appliedFilters.stageFilter),
      admittedBy:
        appliedFilters.admittedByFilter === "ALL"
          ? undefined
          : appliedFilters.admittedByFilter,
      search,
      page,
      pageSize: PAGE_SIZE,
    })
      .then(({ tickets: data, totalCount: total }) => {
        if (!isCurrent()) return;
        setTickets(data || []);
        setTotalCount(total || 0);
      })
      .catch((err) => {
        if (!isCurrent()) return;
        const status = Number(err?.response?.status);
        if (!err?.response || (Number.isFinite(status) && status >= 500)) {
          setLoadError(
            "Tickets couldn't be loaded right now. Nothing has changed on your tickets — try again in a moment.",
          );
          return;
        }
        setLoadError(
          err?.response?.data?.message || "Could not load your tickets.",
        );
      })
      .finally(() => {
        if (isCurrent()) setIsFiltering(false);
      });
  }, [teamTenantSlug, archived, appliedFilters, search, page]);

  useEffect(load, [load, filterRequest]);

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
  /** @param {string} value */
  const handleFilterChange = (value) => {
    setFilter(value);
    setAppliedFilters((current) => ({ ...current, filter: value }));
    setPage(1);
  };
  const applyFilters = () => {
    setAppliedFilters({ filter, eventFilter, stageFilter, admittedByFilter });
    setPage(1);
    setFilterRequest((value) => value + 1);
  };

  return {
    tickets,
    totalCount,
    error,
    setError,
    loadError,
    setLoadError,
    filter,
    setFilter,
    stageFilter,
    setStageFilter,
    admittedByFilter,
    setAdmittedByFilter,
    admitters,
    filterRequest,
    setFilterRequest,
    isFiltering,
    appliedFilters,
    setAppliedFilters,
    searchInput,
    setSearchInput,
    search,
    page,
    setPage,
    events,
    eventFilter,
    setEventFilter,
    load,
    selectedEventTitle,
    handleEventFilterChange,
    handleFilterChange,
    applyFilters,
  };
}
