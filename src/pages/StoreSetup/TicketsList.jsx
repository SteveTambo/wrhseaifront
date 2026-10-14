// @ts-nocheck
import { screeningLabel } from "../../lib/cinema";
import TicketRow from "./TicketRow";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { useSearchParams } from "react-router-dom";
import { Alert, Button } from "@mui/material";
import PanelSkeleton from "../../components/PanelSkeleton/PanelSkeleton";
import {
  archiveUsedTickets,
  archiveUnusedTickets,
  restoreArchivedTickets,
  fetchMyTickets,
  fetchTicketByCode,
  fetchTicketEvents,
  fetchTicketAdmitters,
  fetchTicketHistory,
  redeemTicket,
  unredeemTicket,
} from "../../api/storeApi";
import TicketScanner, {
  isScanSupported,
} from "../../components/TicketScanner/TicketScanner";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
import { useStoreSession } from "./StoreSessionContext";
import ListPager from "./ListPager";
import { EVENT_STAGE_LABELS, ticketStageLabel } from "../../lib/eventStage";
import { markMerchantActivitySeen } from "../../lib/merchantNotifications";
import { selectCurrentUser } from "../../redux/authSlice";
import { localStore } from "../../lib/safeStorage";

// The event this door is working, for tenants running several at once.
// Stored per tenant because it's a standing setting.
const eventFilterKey = (tenantSlug) =>
  `wrhse_ticket_event_filter_${tenantSlug}`;

// 10 keeps the list short on a phone. Scanning looks codes up directly.
const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 350;

// Door list and admission control. The check box stays focused and the
// result is one large banner, so a scan gets a yes or no at a glance.
const TicketsList = () => {
  const { tenantSlug, teamAccess = false } = useStoreSession();
  const teamTenantSlug = teamAccess ? tenantSlug : undefined;
  const currentUser = useSelector(selectCurrentUser);

  const [tickets, setTickets] = useState(null); // null = still loading
  const [totalCount, setTotalCount] = useState(0);
  const [error, setError] = useState(null);
  // Separate from `error` (archive actions) so Retry only reloads the list.
  const [loadError, setLoadError] = useState(null);
  const [filter, setFilter] = useState("ALL");
  const [stageFilter, setStageFilter] = useState("ALL");
  const [admittedByFilter, setAdmittedByFilter] = useState("ALL");
  const [admitters, setAdmitters] = useState([]);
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

  const [codeInput, setCodeInput] = useState("");
  const [checking, setChecking] = useState(false);
  // { kind: "admitted" | "used" | "unknown" | "error", message, ticket }
  const [result, setResult] = useState(null);
  const [undoing, setUndoing] = useState(false);
  // Undo un-admits a guest immediately, so confirm first.
  const [confirmingUndo, setConfirmingUndo] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  // Can't change mid-session.
  const [scanSupported] = useState(isScanSupported);

  useEffect(() => {
    markMerchantActivitySeen("tickets", currentUser?.id);
  }, [currentUser?.id]);

  // Every event this tenant has sold tickets for, independent of the
  // current page. Loaded once; new events appear after a reload.
  const [events, setEvents] = useState([]);
  useEffect(() => {
    fetchTicketEvents(teamTenantSlug)
      .then((list) => {
        setEvents(list);
        // A saved event that's no longer listed would flag every scan as the
        // wrong event, and with one event or none the picker is hidden, so
        // the door had no way to clear it.
        const saved = localStore.get(eventFilterKey(tenantSlug), "ALL");
        if (
          saved !== "ALL" &&
          !list.some((e) => String(e.productId) === String(saved))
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

  // "ALL" (default) shows everything and skips the event mismatch check.
  const [eventFilter, setEventFilter] = useState(() =>
    localStore.get(eventFilterKey(tenantSlug), "ALL"),
  );
  // Set before redeeming so a ticket for the wrong event is caught first.
  // { code, ticket } | null
  const [eventMismatch, setEventMismatch] = useState(null);
  const [admittingAnyway, setAdmittingAnyway] = useState(false);

  const [confirmingArchive, setConfirmingArchive] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [archived, setArchived] = useState(false);

  // History for one ticket at a time, loaded on demand.
  const [openHistoryCode, setOpenHistoryCode] = useState(null);
  const historyRequestRef = useRef(0);
  const [historyState, setHistoryState] = useState(null); // { loading, events, error }

  const [searchParams, setSearchParams] = useSearchParams();

  // Debounce the search and go back to page 1. Only a changed search resets
  // the page: this also ran once on load, and undid a page change made in
  // the first moment.
  useEffect(() => {
    const next = searchInput.trim();
    if (next === search) return undefined;
    const timer = setTimeout(() => {
      setSearch(next);
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput, search]);

  // Only the newest request may update the list, so a slow earlier
  // response can't overwrite a newer search or page.
  const loadRequestRef = useRef(0);

  const load = () => {
    const requestId = ++loadRequestRef.current;
    const isCurrent = () => requestId === loadRequestRef.current;
    setError(null);
    setLoadError(null);
    setIsFiltering(true);
    fetchMyTickets({
      teamTenantSlug,
      archived,
      status:
        appliedFilters.filter === "ALL" ? undefined : appliedFilters.filter,
      productId:
        appliedFilters.eventFilter === "ALL"
          ? undefined
          : appliedFilters.eventFilter,
      eventStage:
        appliedFilters.stageFilter === "ALL"
          ? undefined
          : appliedFilters.stageFilter,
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
        setTickets(data);
        setTotalCount(total);
      })
      .catch((err) => {
        if (!isCurrent()) return;
        const status = Number(err?.response?.status);
        // Don't show a server failure as an empty list: at the door that reads
        // as "no ticket". Keep the current list and show an error.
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
  };

  useEffect(load, [
    appliedFilters,
    filterRequest,
    search,
    page,
    archived,
    teamTenantSlug,
  ]);

  // Arrived from /verify/:code via the phone's camera app. Prefill instead
  // of admitting, since admission can't be undone casually. The param is
  // cleared so a refresh doesn't bring the code back.
  useEffect(() => {
    const fromLink = searchParams.get("code");
    if (!fromLink) return;
    setCodeInput(fromLink);
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  // Accept a scanned verify URL or a typed code.
  const normalise = (raw) => {
    const value = raw.trim();
    const match = value.match(/\/verify\/([^/?#\s]+)/);
    return match ? match[1] : value;
  };

  // Shared by a normal check and the "wrong event, admit anyway" path.
  // Reloads the page afterwards because filters are applied server-side.
  const admit = async (code) => {
    setChecking(true);
    setResult(null);
    try {
      const res = await (eventFilter === "ALL"
        ? redeemTicket(code)
        : redeemTicket(code, eventFilter));
      setResult({ kind: "admitted", message: res.message, ticket: res.data });
      setCodeInput("");
      load();
    } catch (err) {
      const status = err?.response?.status;
      const data = err?.response?.data;
      if (status === 409 && data?.code?.startsWith("CINEMA_")) {
        setResult({ kind: "error", message: data.message });
      } else if (status === 409 && data?.code === "ORDER_REFUNDED") {
        setResult({ kind: "error", message: data.message });
      } else if (status === 409) {
        setResult({ kind: "used", message: data?.message, ticket: data?.data });
        load();
      } else if (status === 404) {
        setResult({
          kind: "unknown",
          message: data?.message || "Not a valid ticket.",
        });
      } else {
        setResult({
          kind: "error",
          message: data?.message || "Could not check that ticket.",
        });
      }
    } finally {
      setChecking(false);
    }
  };

  // Used by both the typed code and the camera.
  const checkCode = async (raw) => {
    if (checking) return;

    const code = normalise(raw);
    if (!code) {
      setResult({
        kind: "unknown",
        message: "That didn't look like a valid ticket code.",
      });
      return;
    }

    // Only when an event is selected. A failed lookup falls through to
    // admit(), which reports the real error.
    if (eventFilter !== "ALL") {
      setChecking(true);
      try {
        const ticket = await fetchTicketByCode(code);
        if (String(ticket.productId) !== String(eventFilter)) {
          setChecking(false);
          if (ticket.admissionKind === "CINEMA" || ticket.cinema) {
            setResult({
              kind: "error",
              message:
                "This ticket is for a different screening. Select its screening before scanning again.",
              ticket,
            });
            return;
          }
          setEventMismatch({ code, ticket });
          return;
        }
      } catch {
        // Fall through to admit() below.
      }
      setChecking(false);
    }

    await admit(code);
  };

  const handleCheck = (e) => {
    e.preventDefault();
    checkCode(codeInput);
  };

  const handleAdmitAnyway = async () => {
    if (!eventMismatch) return;
    setAdmittingAnyway(true);
    try {
      await admit(eventMismatch.code);
    } finally {
      setAdmittingAnyway(false);
      setEventMismatch(null);
    }
  };

  // Keyed by the row id: the list never has the ticket code.
  const toggleHistory = (id) => {
    // Only the latest request may write, so a slow response for one row
    // can't land under another.
    const request = ++historyRequestRef.current;
    if (openHistoryCode === id) {
      setOpenHistoryCode(null);
      return;
    }
    setOpenHistoryCode(id);
    setHistoryState({ loading: true, events: null, error: null });
    fetchTicketHistory(id)
      .then((events) => {
        if (request === historyRequestRef.current)
          setHistoryState({ loading: false, events, error: null });
      })
      .catch((err) => {
        if (request === historyRequestRef.current)
          setHistoryState({
            loading: false,
            events: null,
            error: err?.response?.data?.message || "Could not load history.",
          });
      });
  };

  // The scanner returns the verify URL; normalise() extracts the code.
  const handleScanned = (value) => {
    setScannerOpen(false);
    checkCode(value);
  };

  // Offered only right after an admission.
  const handleUndo = async () => {
    if (!result?.ticket?.code || undoing) return;
    setUndoing(true);
    try {
      await unredeemTicket(result.ticket.code);
      load();
      setResult(null);
    } catch (err) {
      setResult({
        kind: "error",
        message:
          err?.response?.data?.message || "Could not reopen that ticket.",
      });
    } finally {
      setUndoing(false);
      setConfirmingUndo(false);
    }
  };

  const handleClearUsed = async () => {
    setArchiving(true);
    try {
      await archiveUsedTickets();
      setPage(1);
      load();
    } catch (err) {
      setError(err?.response?.data?.message || "Could not clear used tickets.");
    } finally {
      setArchiving(false);
      setConfirmingArchive(false);
    }
  };

  const handleClearUnused = async () => {
    setArchiving(true);
    try {
      await archiveUnusedTickets();
      setPage(1);
      load();
    } catch (err) {
      setError(
        err?.response?.data?.message || "Could not clear unused tickets.",
      );
    } finally {
      setArchiving(false);
      setConfirmingArchive(false);
    }
  };

  const handleRestoreArchived = async () => {
    setArchiving(true);
    try {
      await restoreArchivedTickets();
      setPage(1);
      load();
    } catch (err) {
      setError(
        err?.response?.data?.message || "Could not restore archived tickets.",
      );
    } finally {
      setArchiving(false);
      setConfirmingArchive(false);
    }
  };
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

  const selectedEventTitle = useMemo(
    () =>
      events.find((e) => String(e.productId) === String(eventFilter))
        ?.productTitle,
    [events, eventFilter],
  );

  const handleEventFilterChange = (value) => {
    setEventFilter(value);
    localStore.set(eventFilterKey(tenantSlug), value);
  };

  // All / Unused / Used look and behave like tabs, so they apply at once.
  // Only this choice is applied; the dropdowns above still wait for Go.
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

      <div className="ticketFilters">
        {events.length > 0 && (
          <>
            <label htmlFor="ticketEventFilter">Event / screening</label>
            <select
              id="ticketEventFilter"
              value={eventFilter}
              onChange={(e) => handleEventFilterChange(e.target.value)}
            >
              <option value="ALL">All events and screenings</option>
              {events.map((e) => (
                <option key={e.productId} value={e.productId}>
                  {e.productTitle}
                  {e.cinema
                    ? ` · ${screeningLabel(e.cinema)} · ${e.cinema.auditorium}`
                    : ""}
                </option>
              ))}
            </select>
          </>
        )}
        <label htmlFor="ticketAdmittedByFilter">Admitted by</label>
        <select
          id="ticketAdmittedByFilter"
          value={admittedByFilter}
          onChange={(e) => {
            setAdmittedByFilter(e.target.value);
          }}
        >
          <option value="ALL">Anyone</option>
          {admitters.map((user) => (
            <option key={user.id} value={user.id}>
              {user.username}
            </option>
          ))}
        </select>

        <label htmlFor="ticketStageFilter">Ticket stage</label>
        <select
          id="ticketStageFilter"
          value={stageFilter}
          onChange={(e) => {
            setStageFilter(e.target.value);
          }}
        >
          <option value="ALL">All stages</option>
          {Object.entries(EVENT_STAGE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="ticketFilterGo"
          onClick={applyFilters}
          disabled={isFiltering}
          aria-busy={isFiltering}
        >
          {isFiltering ? "Filtering…" : "Go"}
        </button>
      </div>

      {isFiltering && (
        <div className="ticketFilterProgress" role="status" aria-live="polite">
          <span>Updating tickets</span>
          <div className="ticketFilterProgressTrack" aria-hidden="true">
            <span />
          </div>
        </div>
      )}

      <form className="ticketCheck" onSubmit={handleCheck}>
        <label htmlFor="ticketCode">Check a ticket</label>
        <div className="ticketCheckRow">
          <input
            id="ticketCode"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            placeholder="Scan the QR or type the code"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck="false"
          />
          {/* Only where the device can decode QR codes. */}
          {scanSupported && (
            <button
              type="button"
              className="ticketScanBtn"
              onClick={() => setScannerOpen(true)}
              disabled={checking}
            >
              Scan
            </button>
          )}
          <button type="submit" disabled={checking || !codeInput.trim()}>
            {checking ? "Checking…" : "Admit"}
          </button>
        </div>
        <p className="ticketCheckHint">
          {scanSupported
            ? "Tap Scan to use the camera, or type the code. A scanner gun pasting the whole link works too."
            : "A scanner pastes the whole link. That works too."}
        </p>
      </form>

      <TicketScanner
        open={scannerOpen}
        onDetected={handleScanned}
        onClose={() => setScannerOpen(false)}
      />

      {result && (
        <div
          className={`ticketResult ticketResult--${result.kind}`}
          role="status"
        >
          <strong>
            {result.kind === "admitted" && "Admitted"}
            {result.kind === "used" && "Already used"}
            {result.kind === "unknown" && "Not valid"}
            {result.kind === "error" && "Couldn't check"}
          </strong>
          {result.ticket && (
            <span className="ticketResultMeta">
              {result.ticket.productTitle}
              {result.ticket.cinema
                ? ` · ${screeningLabel(result.ticket.cinema)} · ${result.ticket.cinema.auditorium}`
                : ` · Ticket stage: ${ticketStageLabel(result.ticket)}`}
              {!result.ticket.cinema && result.ticket.eventDate
                ? ` · Event ends ${new Date(result.ticket.eventDate).toLocaleDateString()}`
                : ""}
              {result.ticket.customerName
                ? ` · ${result.ticket.customerName}`
                : ""}
              {result.kind === "used" && result.ticket.redeemedAt
                ? ` · first admitted ${new Date(result.ticket.redeemedAt).toLocaleString()}`
                : ""}
            </span>
          )}
          {result.message && (
            <span className="ticketResultMeta">{result.message}</span>
          )}
          {result.kind === "admitted" && (
            <button
              type="button"
              className="ticketUndo"
              onClick={() => setConfirmingUndo(true)}
              disabled={undoing}
            >
              {undoing ? "Undoing…" : "Undo. That was a mis-scan"}
            </button>
          )}
        </div>
      )}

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
        {[
          ["ALL", "All"],
          ["VALID", "Unused"],
          ["REDEEMED", "Used"],
        ].map(([value, label]) => (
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
                  key={t.id}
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
