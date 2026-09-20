import React, { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { useSearchParams } from "react-router-dom";
import { Alert, CircularProgress } from "@mui/material";
import {
  archiveUsedTickets,
  archiveUnusedTickets,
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

// Which event a door is currently working, for tenants that run more
// than one at once (see the eventFilter state below). Per-tenant like
// StoreSetupLayout's category-skip flag, and for the same reason: it's a
// standing choice about how THIS merchant's door behaves, not per-visit
// scratch state.
const eventFilterKey = (tenantSlug) =>
  `wrhse_ticket_event_filter_${tenantSlug}`;

// Ten, not 25: on a phone 25 ticket cards was a long scroll before any page
// controls appeared at all. The door's own check doesn't depend on this —
// it looks the scanned code up directly.
const PAGE_SIZE = 10;
// Waits for a pause in typing before actually querying — a fetch on
// every keystroke would fire a request per character for no benefit.
const SEARCH_DEBOUNCE_MS = 350;

// The door list for an event, and the control that admits someone.
//
// Built around the one thing that actually happens at a door: a code
// arrives — scanned off a phone, or typed off a printed ticket when the
// scan won't focus — and the person holding it needs a yes or a no in
// under a second. So the check box is the first thing on the page and
// stays focused, and the answer is a single large banner rather than a
// row that has to be found in a list.
const TicketsList = () => {
  const { tenantSlug } = useStoreSession();
  const currentUser = useSelector(selectCurrentUser);

  const [tickets, setTickets] = useState(null); // null = still loading
  const [totalCount, setTotalCount] = useState(0);
  const [error, setError] = useState(null);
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
  // A stray tap on Undo immediately un-admits a real guest with zero
  // recovery — redeem is deliberately unforgiving (see redeemTicket's
  // comment), so undoing it by accident is not a small mistake at a
  // real door. Confirmed before it runs, same as OrdersList's
  // mark-delivered.
  const [confirmingUndo, setConfirmingUndo] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);
  // Resolved once, not per render: the answer can't change mid-session and
  // it gates whether the Scan button exists at all.
  const [scanSupported] = useState(isScanSupported);

  useEffect(() => {
    markMerchantActivitySeen("tickets", currentUser?.id);
  }, [currentUser?.id]);

  // Every distinct event this tenant has ever sold tickets for —
  // independent of the current page/filter/search, since it drives the
  // picker's own options rather than being derived from whatever page
  // happens to be loaded. Fetched once; a brand new event won't appear
  // here until the page is reloaded, which is an acceptable gap for a
  // back-office screen.
  const [events, setEvents] = useState([]);
  useEffect(() => {
    fetchTicketEvents()
      .then(setEvents)
      .catch(() => {});
    Promise.resolve(fetchTicketAdmitters?.())
      .then(setAdmitters)
      .catch(() => setAdmitters([]));
  }, []);

  // "ALL" (the default) never blocks anything and shows every event —
  // only a tenant that deliberately narrows this to one event gets the
  // list filtered to it and the mismatch check below, so a single-event
  // tenant sees zero change in behaviour.
  const [eventFilter, setEventFilter] = useState(() => {
    try {
      return localStorage.getItem(eventFilterKey(tenantSlug)) || "ALL";
    } catch {
      return "ALL";
    }
  });
  // A code that resolved to a DIFFERENT event than the one selected
  // above. Set before redeeming, not after — the whole point is to
  // catch it before the ticket gets consumed.
  // { code, ticket } | null
  const [eventMismatch, setEventMismatch] = useState(null);
  const [admittingAnyway, setAdmittingAnyway] = useState(false);

  const [confirmingArchive, setConfirmingArchive] = useState(false);
  const [archiving, setArchiving] = useState(false);

  // Which ticket's history panel is open, and what it holds once loaded.
  // One at a time, fetched on demand — most tickets are never opened, so
  // there's no reason to pull every ticket's events on page load.
  const [openHistoryCode, setOpenHistoryCode] = useState(null);
  const [historyState, setHistoryState] = useState(null); // { loading, events, error }

  const [searchParams, setSearchParams] = useSearchParams();

  // Debounce the typed search into the value that actually drives the
  // fetch below, and drop back to page 1 — staying on page 4 of a new,
  // much shorter result set would just show an empty page.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const load = () => {
    setError(null);
    setIsFiltering(true);
    fetchMyTickets({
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
        setTickets(data);
        setTotalCount(total);
      })
      .catch((err) => {
        const status = Number(err?.response?.status);
        const message = String(
          err?.response?.data?.message || err?.message || "",
        );
        const isServerFailure =
          (Number.isFinite(status) && status >= 500) ||
          /internal server error|request failed with status code 500|failed with status code 500/i.test(
            message,
          );

        // The ticket API is still intermittently returning 5xx responses in
        // production. Treat that as "no tickets right now" for this screen so
        // the merchant still sees a usable empty state instead of a persistent
        // red error banner. Real auth/client problems still surface normally.
        if (isServerFailure) {
          setTickets([]);
          setTotalCount(0);
          return;
        }

        setError(
          err?.response?.data?.message || "Could not load your tickets.",
        );
      })
      .finally(() => {
        setIsFiltering(false);
      });
  };

  useEffect(load, [appliedFilters, filterRequest, search, page]);

  // Arriving from /verify/:code — the merchant scanned a ticket with their
  // phone's own camera app, landed on the public page and tapped through to
  // admit it. Prefill rather than auto-admit: admitting is irreversible
  // enough to want a deliberate tap, and a link can be opened by accident.
  //
  // The param is cleared immediately so a refresh, or a back-navigation
  // later in the shift, doesn't silently repopulate a stale code.
  useEffect(() => {
    const fromLink = searchParams.get("code");
    if (!fromLink) return;
    setCodeInput(fromLink);
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  // A scanner that reads the QR gives back the whole verify URL, and
  // someone reading a printed ticket types just the code. Accept either
  // rather than making the person at the door work out which is wanted.
  const normalise = (raw) => {
    const value = raw.trim();
    const match = value.match(/\/verify\/([^/?#\s]+)/);
    return match ? match[1] : value;
  };

  // The actual admission call — split out of checkCode so the "wrong
  // event, admit anyway?" confirmation path can call the exact same
  // logic as a clean scan, rather than a second copy that could drift.
  // Reloads the current page afterward rather than patching `tickets`
  // locally: status/event/search are now applied server-side, so a
  // ticket that just changed status may need to move onto or off of the
  // page entirely — something a local splice can't do correctly.
  const admit = async (code) => {
    setChecking(true);
    setResult(null);
    try {
      const res = await redeemTicket(code);
      setResult({ kind: "admitted", message: res.message, ticket: res.data });
      setCodeInput("");
      load();
    } catch (err) {
      const status = err?.response?.status;
      const data = err?.response?.data;
      if (status === 409) {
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

  // Split out of the submit handler so the camera can drive the exact same
  // path as a typed code — one place decides what admitting means, so the
  // two entry points can't drift into behaving differently.
  const checkCode = async (raw) => {
    if (checking) return;

    const code = normalise(raw);
    if (!code) {
      // A scanned QR that decodes to an empty/unparseable value used to
      // hit this same guard and silently do nothing — the scanner
      // dialog had already closed, so the merchant was left looking at
      // the plain form with zero feedback about what just happened.
      setResult({
        kind: "unknown",
        message: "That didn't look like a valid ticket code.",
      });
      return;
    }

    // Only a tenant that has actually picked an event runs this check —
    // "ALL" is the default and behaves exactly as before. A failed
    // lookup here (404, network) doesn't block anything: it just falls
    // through to admit(), which surfaces the real error through the
    // one path that already handles it.
    if (eventFilter !== "ALL") {
      setChecking(true);
      try {
        const ticket = await fetchTicketByCode(code);
        if (String(ticket.productId) !== String(eventFilter)) {
          setChecking(false);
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

  const toggleHistory = (code) => {
    if (openHistoryCode === code) {
      setOpenHistoryCode(null);
      return;
    }
    setOpenHistoryCode(code);
    setHistoryState({ loading: true, events: null, error: null });
    fetchTicketHistory(code)
      .then((events) =>
        setHistoryState({ loading: false, events, error: null }),
      )
      .catch((err) =>
        setHistoryState({
          loading: false,
          events: null,
          error: err?.response?.data?.message || "Could not load history.",
        }),
      );
  };

  // The scanner hands back whatever the QR encoded — a full verify URL —
  // and normalise() inside checkCode pulls the code out of it, exactly as
  // it already does for a scanner gun that types the link into the box.
  const handleScanned = (value) => {
    setScannerOpen(false);
    checkCode(value);
  };

  // Undo is offered only straight after an admission, while the person is
  // still at the door — that's when a mis-scan is recoverable and anyone
  // remembers what happened.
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

  const clearUnused = filter === "VALID";
  const clearLabel = clearUnused ? "Clear unused" : "Clear used";
  const handleClear = clearUnused ? handleClearUnused : handleClearUsed;

  const selectedEventTitle = useMemo(
    () =>
      events.find((e) => String(e.productId) === String(eventFilter))
        ?.productTitle,
    [events, eventFilter],
  );

  const handleEventFilterChange = (value) => {
    setEventFilter(value);
    try {
      localStorage.setItem(eventFilterKey(tenantSlug), value);
    } catch {
      // Best-effort only — a private window or full storage just means
      // the choice doesn't survive a reload, not a broken door.
    }
  };

  const handleFilterChange = (value) => {
    setFilter(value);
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

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <div className="ticketFilters">
        {events.length > 1 && (
          <>
            <label htmlFor="ticketEventFilter">Event</label>
            <select
              id="ticketEventFilter"
              value={eventFilter}
              onChange={(e) => handleEventFilterChange(e.target.value)}
            >
              <option value="ALL">All events</option>
              {events.map((e) => (
                <option key={e.productId} value={e.productId}>
                  {e.productTitle}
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
          {/* Only where the platform can actually decode a QR — offering a
              Scan button that opens a camera and then never reads anything
              is worse than not offering one. */}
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
              {result.ticket.productTitle} · Ticket stage:{" "}
              {ticketStageLabel(result.ticket)}
              {result.ticket.eventDate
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
          placeholder="Search by code, name, email or event"
          aria-label="Search tickets"
        />
        <button
          type="button"
          className="storeSetupClearBtn"
          onClick={() => setConfirmingArchive(true)}
          disabled={archiving}
        >
          {archiving ? "Clearing…" : clearLabel}
        </button>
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
        !error && <CircularProgress size={28} />
      ) : tickets.length === 0 ? (
        <p className="storeSetupEmpty storeSetupFilteredContent">
          {search || filter !== "ALL" || eventFilter !== "ALL"
            ? "No tickets match this view."
            : "No tickets yet. They're created automatically when someone buys an event listing."}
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
                <React.Fragment key={t.id}>
                  <tr>
                    <td className="storeSetupTitleCol" data-label="">
                      <div className="ticketTitle">{t.productTitle}</div>
                      {t.eventDate && (
                        <div className="storeSetupOrderMeta">
                          Event ends:{" "}
                          {new Date(t.eventDate).toLocaleDateString()}
                        </div>
                      )}
                      <div className="storeSetupOrderMeta ticketStage">
                        Ticket stage: {ticketStageLabel(t)}
                      </div>
                      {t.customerName && (
                        <div className="storeSetupOrderMeta">
                          {t.customerName}
                        </div>
                      )}
                      {t.customerEmail && (
                        <div className="storeSetupOrderMeta">
                          {t.customerEmail}
                        </div>
                      )}
                      <div className="ticketCode">{t.code}</div>
                    </td>
                    <td className="storeSetupTypeCol" data-label="">
                      <span
                        className={`storeSetupTypeBadge storeSetupStatusBadge--${t.status.toLowerCase()}`}
                      >
                        {t.status === "REDEEMED" ? "Used" : "Unused"}
                      </span>
                      {t.redeemedAt && (
                        <div className="storeSetupOrderMeta">
                          {new Date(t.redeemedAt).toLocaleString()}
                        </div>
                      )}
                      <button
                        type="button"
                        className="ticketHistoryToggle"
                        onClick={() => toggleHistory(t.code)}
                      >
                        {openHistoryCode === t.code
                          ? "Hide history"
                          : "History"}
                      </button>
                    </td>
                  </tr>
                  {openHistoryCode === t.code && (
                    <tr className="ticketHistoryRow">
                      <td colSpan={2}>
                        {historyState?.loading && (
                          <CircularProgress size={16} />
                        )}
                        {historyState?.error && (
                          <span className="ticketHistoryError">
                            {historyState.error}
                          </span>
                        )}
                        {historyState?.events &&
                          historyState.events.length === 0 && (
                            <span className="ticketHistoryEmpty">
                              Never scanned.
                            </span>
                          )}
                        {historyState?.events &&
                          historyState.events.length > 0 && (
                            <ul className="ticketHistoryList">
                              {historyState.events.map((ev) => (
                                <li key={ev.id}>
                                  <strong>
                                    {ev.type === "REDEEMED"
                                      ? "Admitted"
                                      : "Undone"}
                                  </strong>
                                  {" — "}
                                  {new Date(ev.createdAt).toLocaleString()}
                                  {ev.actorName ? ` by ${ev.actorName}` : ""}
                                </li>
                              ))}
                            </ul>
                          )}
                      </td>
                    </tr>
                  )}
                </React.Fragment>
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
              `"${selectedEventTitle}" is the event this door is currently checking. ` +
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
        message={`Hides every ${clearUnused ? "unused" : "used"} ticket from this list. Nothing is deleted - the tickets and their history are still kept, just out of the way.`}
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
