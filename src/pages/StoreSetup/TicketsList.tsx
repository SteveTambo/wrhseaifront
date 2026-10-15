import { useEffect, useRef, useState } from "react";
import TicketRow from "./TicketRow";
import type { HistoryState, Ticket } from "./TicketRow";
import { useSelector } from "react-redux";
import { useSearchParams } from "react-router-dom";
import { Alert, Button } from "@mui/material";
import PanelSkeleton from "../../components/PanelSkeleton/PanelSkeleton";
import { isScanSupported } from "../../components/TicketScanner/TicketScanner";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
import { useStoreSession } from "./StoreSessionContext";
import ListPager from "./ListPager";
import { markMerchantActivitySeen } from "../../lib/merchantNotifications";
import { selectCurrentUser } from "../../redux/authSlice";
import useTicketFilters from "./useTicketFilters";
import useTicketActions from "./useTicketActions";
import TicketFilters from "./TicketFilters";
import TicketCheckPanel from "./TicketCheckPanel";

// 10 keeps the list short on a phone. Scanning looks codes up directly.
const PAGE_SIZE = 10;
const STATUS_FILTERS = [
  { value: "ALL", label: "All" },
  { value: "VALID", label: "Unused" },
  { value: "REDEEMED", label: "Used" },
] as const;

// Door list and admission control. The check box stays focused and the
// result is one large banner, so a scan gets a yes or no at a glance.
type TicketCheckResult = {
  kind: "admitted" | "used" | "unknown" | "error";
  message?: string;
  ticket?: Ticket;
};
type TicketEventMismatch = { code: string; ticket: Ticket };

const TicketsList = () => {
  const { tenantSlug, teamAccess = false } = useStoreSession();
  const teamTenantSlug = teamAccess ? tenantSlug : undefined;
  const currentUser = useSelector(selectCurrentUser);

  const [codeInput, setCodeInput] = useState("");
  const [checking, setChecking] = useState(false);
  // { kind: "admitted" | "used" | "unknown" | "error", message, ticket }
  const [result, setResult] = useState<TicketCheckResult | null>(null);
  const [undoing, setUndoing] = useState(false);
  // Undo un-admits a guest immediately, so confirm first.
  const [confirmingUndo, setConfirmingUndo] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  // Can't change mid-session.
  const [scanSupported] = useState(isScanSupported);

  useEffect(() => {
    markMerchantActivitySeen("tickets", currentUser?.id);
  }, [currentUser?.id]);

  // Set before redeeming so a ticket for the wrong event is caught first.
  // { code, ticket } | null
  const [eventMismatch, setEventMismatch] =
    useState<TicketEventMismatch | null>(null);
  const [admittingAnyway, setAdmittingAnyway] = useState(false);

  const [confirmingArchive, setConfirmingArchive] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [archived, setArchived] = useState(false);
  const ticketFilters = useTicketFilters({
    tenantSlug,
    teamTenantSlug,
    archived,
  });
  const {
    tickets,
    totalCount,
    error,
    setError,
    loadError,
    filter,
    stageFilter,
    setStageFilter,
    admittedByFilter,
    setAdmittedByFilter,
    admitters,
    isFiltering,
    appliedFilters,
    searchInput,
    setSearchInput,
    search,
    page,
    setPage,
    events,
    eventFilter,
    load,
    selectedEventTitle,
    handleEventFilterChange,
    handleFilterChange,
    applyFilters,
  } = ticketFilters;

  // History for one ticket at a time, loaded on demand.
  const [openHistoryCode, setOpenHistoryCode] = useState<
    string | number | null
  >(null);
  const historyRequestRef = useRef(0);
  const [historyState, setHistoryState] = useState<HistoryState | null>(null);

  const [searchParams, setSearchParams] = useSearchParams();

  // Arrived from /verify/:code via the phone's camera app. Prefill instead
  // of admitting, since admission can't be undone casually. The param is
  // cleared so a refresh doesn't bring the code back.
  useEffect(() => {
    const fromLink = searchParams.get("code");
    if (!fromLink) return;
    setCodeInput(fromLink);
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  const {
    handleCheck,
    handleAdmitAnyway,
    toggleHistory,
    handleScanned,
    handleUndo,
    handleClearUsed,
    handleClearUnused,
    handleRestoreArchived,
  } = useTicketActions({
    eventFilter,
    checking,
    setChecking,
    setResult,
    setCodeInput,
    load,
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
    setPage,
    setError,
    setConfirmingArchive,
    codeInput,
  });
  const clearUnused = appliedFilters.filter === "VALID";
  const clearLabel = archived
    ? "Restore all archived"
    : clearUnused
      ? "Clear expired unused"
      : "Clear used";
  const handleClear = archived
    ? handleRestoreArchived
    : clearUnused
      ? handleClearUnused
      : handleClearUsed;

  return (
    <div className="storeSetupPanel">
      <div className="storeSetupPanelHeader">
        <h2>Tickets</h2>
      </div>

      {loadError && (
        <Alert
          severity="error"
          sx={{ mb: 2 }}
          action={
            <Button color="inherit" size="small" onClick={load}>
              Retry
            </Button>
          }
        >
          {loadError}
        </Alert>
      )}

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <TicketFilters
        events={events}
        eventFilter={eventFilter}
        onEventFilterChange={handleEventFilterChange}
        admittedByFilter={admittedByFilter}
        setAdmittedByFilter={setAdmittedByFilter}
        admitters={admitters}
        stageFilter={stageFilter}
        setStageFilter={setStageFilter}
        applyFilters={applyFilters}
        isFiltering={isFiltering}
      />
      <TicketCheckPanel
        handleCheck={handleCheck}
        codeInput={codeInput}
        setCodeInput={setCodeInput}
        scanSupported={scanSupported}
        scannerOpen={scannerOpen}
        setScannerOpen={setScannerOpen}
        handleScanned={handleScanned}
        checking={checking}
        result={result}
        setConfirmingUndo={setConfirmingUndo}
        undoing={undoing}
      />

      <div className="storeSetupListToolbar">
        <input
          type="search"
          className="storeSetupSearch"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search by name, email, event or ref"
          aria-label="Search tickets"
        />
        {!teamAccess && (
          <button
            type="button"
            className="storeSetupClearBtn"
            onClick={() => setConfirmingArchive(true)}
            disabled={archiving}
          >
            {archiving ? "Updating…" : clearLabel}
          </button>
        )}
      </div>

      <div className="ticketFilters" aria-label="Ticket archive view">
        {[false, true].map((value) => (
          <button
            key={String(value)}
            type="button"
            className={archived === value ? "isActive" : ""}
            aria-pressed={archived === value}
            disabled={archiving}
            onClick={() => {
              setArchived(value);
              setPage(1);
              setConfirmingArchive(false);
            }}
          >
            {value ? "Archived" : "Active"}
          </button>
        ))}
      </div>

      <div className="ticketFilters">
        {STATUS_FILTERS.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            className={filter === value ? "isActive" : ""}
            onClick={() => handleFilterChange(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {tickets === null ? (
        !error && !loadError && <PanelSkeleton />
      ) : tickets.length === 0 ? (
        <p className="storeSetupEmpty storeSetupFilteredContent">
          {search || filter !== "ALL" || eventFilter !== "ALL"
            ? "No tickets match this view."
            : "No tickets yet. They're created automatically when someone buys an event ticket or screening."}
        </p>
      ) : (
        <div
          key={`${appliedFilters.filter}-${appliedFilters.eventFilter}-${appliedFilters.stageFilter}-${appliedFilters.admittedByFilter}-${search}`}
          className="storeSetupFilteredContent"
        >
          <table className="storeSetupTable storeSetupTicketsTable">
            <thead>
              <tr>
                <th className="storeSetupTitleCol">Ticket</th>
                <th className="storeSetupTypeCol">Status</th>
              </tr>
            </thead>
            <tbody>
              {tickets.map((t) => (
                <TicketRow
                  key={t.id ?? t.code}
                  ticket={t}
                  toggleHistory={toggleHistory}
                  openHistoryCode={openHistoryCode}
                  historyState={historyState}
                />
              ))}
            </tbody>
          </table>

          <ListPager
            page={page}
            pageSize={PAGE_SIZE}
            totalCount={totalCount}
            noun="ticket"
            onChange={setPage}
          />
        </div>
      )}

      <ConfirmDialog
        open={confirmingUndo}
        title="Undo this admission?"
        message="This un-admits the guest. Only do this if the scan really was a mistake."
        confirmLabel="Undo"
        confirmColor="error"
        busy={undoing}
        onConfirm={handleUndo}
        onClose={() => setConfirmingUndo(false)}
      />

      <ConfirmDialog
        open={!!eventMismatch}
        title="Wrong event?"
        message={
          eventMismatch
            ? `This ticket is for "${eventMismatch.ticket?.productTitle}", not ` +
              `"${selectedEventTitle || "the selected event"}", the event this door is checking. ` +
              `Admit it anyway?`
            : ""
        }
        confirmLabel="Admit anyway"
        confirmColor="warning"
        busy={admittingAnyway}
        onConfirm={handleAdmitAnyway}
        onClose={() => setEventMismatch(null)}
      />

      <ConfirmDialog
        open={confirmingArchive}
        title={`${clearLabel} tickets?`}
        message={
          archived
            ? "Returns all archived tickets for your store to the active list, including tickets outside the current filters. Admission status and history stay the same."
            : clearUnused
              ? "Moves unused tickets to Archived only after their event ended more than a day ago. Upcoming and undated tickets stay active. You can restore archived tickets later."
              : "Moves used tickets to Archived. Admission status and history are kept, and you can restore them there."
        }
        confirmLabel={clearLabel}
        confirmColor="primary"
        busy={archiving}
        onConfirm={handleClear}
        onClose={() => setConfirmingArchive(false)}
      />
    </div>
  );
};

export default TicketsList;
