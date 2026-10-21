import { useCallback, useEffect, useRef, useState } from "react";
import i18n from "../../i18n";
import "../../i18n/lazy";
import { fetchMyTickets } from "../../api/storeApi";
import useTicketEvents from "./useTicketEvents";

const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 350;
type TicketStageFilter = NonNullable<
  Parameters<typeof fetchMyTickets>[0]
>["eventStage"];
type Ticket = Awaited<ReturnType<typeof fetchMyTickets>>["tickets"][number];

/** @param {{ tenantSlug: string, teamTenantSlug: string|undefined, archived: boolean }} options */
export default function useTicketFilters({
  tenantSlug,
  teamTenantSlug,
  archived,
}: {
  tenantSlug: string;
  teamTenantSlug: string | undefined;
  archived: boolean;
}) {
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [totalCount, setTotalCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filter, setFilter] = useState("ALL");
  const [stageFilter, setStageFilter] = useState("ALL");
  const [admittedByFilter, setAdmittedByFilter] = useState("ALL");
  const {
    events,
    eventFilter,
    setEventFilter,
    admitters,
    selectedEventTitle,
    handleEventFilterChange,
  } = useTicketEvents({ tenantSlug, teamTenantSlug });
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
  const loadRequestRef = useRef(0);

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
          : (appliedFilters.filter as "VALID" | "REDEEMED"),
      productId:
        appliedFilters.eventFilter === "ALL"
          ? undefined
          : appliedFilters.eventFilter,
      eventStage:
        appliedFilters.stageFilter === "ALL"
          ? undefined
          : (appliedFilters.stageFilter as TicketStageFilter),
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
        // Admitting the last ticket of the final page leaves it empty; step
        // back to the last page that still has tickets.
        if (!data?.length && (total ?? 0) > 0 && page > 1) {
          setPage(Math.max(1, Math.ceil((total ?? 0) / PAGE_SIZE)));
          return;
        }
        setTickets(data || []);
        setTotalCount(total || 0);
      })
      .catch((err) => {
        if (!isCurrent()) return;
        const status = Number(err?.response?.status);
        if (!err?.response || (Number.isFinite(status) && status >= 500)) {
          setLoadError(
            i18n.t("merchant.useTicketFilters.ticketsCouldnTBeLoaded"),
          );
          return;
        }
        setLoadError(
          err?.response?.data?.message ||
            i18n.t("merchant.useTicketFilters.couldNotLoadYourTickets"),
        );
      })
      .finally(() => {
        if (isCurrent()) setIsFiltering(false);
      });
  }, [teamTenantSlug, archived, appliedFilters, search, page]);

  useEffect(load, [load, filterRequest]);

  /** @param {string} value */
  const handleFilterChange = (value: string) => {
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
