import { useEffect, useRef, useState, type ComponentProps } from "react";
import { useSearchParams } from "react-router-dom";
import { isScanSupported } from "../../components/TicketScanner/TicketScanner";
import useTicketFilters from "./useTicketFilters";
import useTicketActions, {
  type TicketCheckResult,
  type TicketEventMismatch,
} from "./useTicketActions";
import TicketCheckPanel from "./TicketCheckPanel";
import TicketsListResults from "./TicketsListResults";
import TicketsListDialogs from "./TicketsListDialogs";
import TicketsListControls from "./TicketsListControls";
import type { HistoryState } from "./TicketRow";

const PAGE_SIZE = 10;

interface Options {
  tenantSlug: string;
  teamTenantSlug: string | undefined;
  teamAccess: boolean;
}

export default function useTicketsListPage({
  tenantSlug,
  teamTenantSlug,
  teamAccess,
}: Options) {
  const [codeInput, setCodeInput] = useState("");
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<TicketCheckResult | null>(null);
  const [undoing, setUndoing] = useState(false);
  const [confirmingUndo, setConfirmingUndo] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scanSupported] = useState(isScanSupported);
  const [eventMismatch, setEventMismatch] =
    useState<TicketEventMismatch | null>(null);
  const [admittingAnyway, setAdmittingAnyway] = useState(false);
  const [confirmingArchive, setConfirmingArchive] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [archived, setArchived] = useState(false);
  const filters = useTicketFilters({ tenantSlug, teamTenantSlug, archived });
  const [openHistoryCode, setOpenHistoryCode] = useState<
    string | number | null
  >(null);
  const historyRequestRef = useRef(0);
  const [historyState, setHistoryState] = useState<HistoryState | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    const fromLink = searchParams.get("code");
    if (!fromLink) return;
    setCodeInput(fromLink);
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  const actions = useTicketActions({
    eventFilter: filters.eventFilter,
    checking,
    setChecking,
    setResult,
    setCodeInput,
    load: filters.load,
    setEventMismatch,
    eventMismatch,
    setAdmittingAnyway,
    openHistoryCode,
    setOpenHistoryCode,
    historyRequestRef,
    setHistoryState,
    setScannerOpen,
    result,
    undoing,
    setUndoing,
    setConfirmingUndo,
    setArchiving,
    setPage: filters.setPage,
    setError: filters.setError,
    setConfirmingArchive,
    codeInput,
  });
  const clearUnused = filters.appliedFilters.filter === "VALID";
  const clearLabel = archived
    ? "Restore all archived"
    : clearUnused
      ? "Clear expired unused"
      : "Clear used";
  const handleClear = archived
    ? actions.handleRestoreArchived
    : clearUnused
      ? actions.handleClearUnused
      : actions.handleClearUsed;

  const checkPanelProps: ComponentProps<typeof TicketCheckPanel> = {
    handleCheck: actions.handleCheck,
    codeInput,
    setCodeInput,
    scanSupported,
    scannerOpen,
    setScannerOpen,
    handleScanned: actions.handleScanned,
    checking,
    result,
    setConfirmingUndo,
    undoing,
  };
  const controlsProps: ComponentProps<typeof TicketsListControls> = {
    loadError: filters.loadError,
    error: filters.error,
    onRetry: filters.load,
    filters: {
      events: filters.events,
      eventFilter: filters.eventFilter,
      onEventFilterChange: filters.handleEventFilterChange,
      admittedByFilter: filters.admittedByFilter,
      setAdmittedByFilter: filters.setAdmittedByFilter,
      admitters: filters.admitters,
      stageFilter: filters.stageFilter,
      setStageFilter: filters.setStageFilter,
      applyFilters: filters.applyFilters,
      isFiltering: filters.isFiltering,
    },
    searchInput: filters.searchInput,
    onSearchChange: filters.setSearchInput,
    teamAccess,
    archiving,
    clearLabel,
    onOpenArchive: () => setConfirmingArchive(true),
    archived,
    onArchiveChange: (value) => {
      setArchived(value);
      filters.setPage(1);
      setConfirmingArchive(false);
    },
    filter: filters.filter,
    onFilterChange: filters.handleFilterChange,
  };
  const resultsProps: ComponentProps<typeof TicketsListResults> = {
    tickets: filters.tickets,
    error: filters.error,
    loadError: filters.loadError,
    search: filters.search,
    filter: filters.filter,
    eventFilter: filters.eventFilter,
    toggleHistory: actions.toggleHistory,
    openHistoryCode,
    historyState,
    page: filters.page,
    pageSize: PAGE_SIZE,
    totalCount: filters.totalCount,
    resultsKey: `${filters.appliedFilters.filter}-${filters.appliedFilters.eventFilter}-${filters.appliedFilters.stageFilter}-${filters.appliedFilters.admittedByFilter}-${filters.search}`,
    setPage: filters.setPage,
  };
  const dialogsProps: ComponentProps<typeof TicketsListDialogs> = {
    confirmingUndo,
    undoing,
    onUndo: actions.handleUndo,
    onCloseUndo: () => setConfirmingUndo(false),
    eventMismatch,
    selectedEventTitle: filters.selectedEventTitle,
    admittingAnyway,
    onAdmitAnyway: actions.handleAdmitAnyway,
    onCloseEventMismatch: () => setEventMismatch(null),
    confirmingArchive,
    clearLabel,
    archived,
    clearUnused,
    archiving,
    onClear: handleClear,
    onCloseArchive: () => setConfirmingArchive(false),
  };

  return { checkPanelProps, controlsProps, resultsProps, dialogsProps };
}
