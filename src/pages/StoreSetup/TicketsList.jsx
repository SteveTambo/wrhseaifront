import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Alert, CircularProgress } from "@mui/material";
import { fetchMyTickets, redeemTicket, unredeemTicket } from "../../api/storeApi";
import TicketScanner, { isScanSupported } from "../../components/TicketScanner/TicketScanner";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";

// The door list for an event, and the control that admits someone.
//
// Built around the one thing that actually happens at a door: a code
// arrives — scanned off a phone, or typed off a printed ticket when the
// scan won't focus — and the person holding it needs a yes or a no in
// under a second. So the check box is the first thing on the page and
// stays focused, and the answer is a single large banner rather than a
// row that has to be found in a list.
const TicketsList = () => {
  const [tickets, setTickets] = useState(null); // null = still loading
  const [totalCount, setTotalCount] = useState(0);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState("ALL");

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

  const [searchParams, setSearchParams] = useSearchParams();

  const load = () => {
    setError(null);
    fetchMyTickets()
      .then(({ tickets: data, totalCount: total }) => {
        setTickets(data);
        setTotalCount(total);
      })
      .catch((err) => setError(err?.response?.data?.message || "Could not load your tickets."));
  };

  useEffect(load, []);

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
      setResult({ kind: "unknown", message: "That didn't look like a valid ticket code." });
      return;
    }

    setChecking(true);
    setResult(null);
    try {
      const res = await redeemTicket(code);
      setResult({ kind: "admitted", message: res.message, ticket: res.data });
      setCodeInput("");
      // Keep the list honest without a full refetch round trip.
      setTickets((prev) =>
        prev ? prev.map((t) => (t.code === code ? { ...t, ...res.data } : t)) : prev,
      );
    } catch (err) {
      const status = err?.response?.status;
      const data = err?.response?.data;
      if (status === 409) {
        setResult({ kind: "used", message: data?.message, ticket: data?.data });
        setTickets((prev) =>
          prev ? prev.map((t) => (t.code === code ? { ...t, ...(data?.data || {}) } : t)) : prev,
        );
      } else if (status === 404) {
        setResult({ kind: "unknown", message: data?.message || "Not a valid ticket." });
      } else {
        setResult({ kind: "error", message: data?.message || "Could not check that ticket." });
      }
    } finally {
      setChecking(false);
    }
  };

  const handleCheck = (e) => {
    e.preventDefault();
    checkCode(codeInput);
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
      const res = await unredeemTicket(result.ticket.code);
      setTickets((prev) =>
        prev ? prev.map((t) => (t.code === res.data.code ? { ...t, ...res.data } : t)) : prev,
      );
      setResult(null);
    } catch (err) {
      setResult({
        kind: "error",
        message: err?.response?.data?.message || "Could not reopen that ticket.",
      });
    } finally {
      setUndoing(false);
      setConfirmingUndo(false);
    }
  };

  const counts = useMemo(() => {
    const all = tickets || [];
    return {
      all: all.length,
      valid: all.filter((t) => t.status === "VALID").length,
      redeemed: all.filter((t) => t.status === "REDEEMED").length,
    };
  }, [tickets]);

  const shown = useMemo(() => {
    if (!tickets) return [];
    if (filter === "ALL") return tickets;
    return tickets.filter((t) => t.status === filter);
  }, [tickets, filter]);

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

      {/* tickets is capped at 500 (newest first) server-side — checking/
          redeeming a code is unaffected either way (always a live
          lookup by code), but the list/counts below it would otherwise
          silently miss an event's earliest buyers with no indication. */}
      {tickets !== null && totalCount > tickets.length && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Showing your {tickets.length} most recent tickets of {totalCount} total.
        </Alert>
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
            : "A scanner pastes the whole link — that works too."}
        </p>
      </form>

      <TicketScanner
        open={scannerOpen}
        onDetected={handleScanned}
        onClose={() => setScannerOpen(false)}
      />

      {result && (
        <div className={`ticketResult ticketResult--${result.kind}`} role="status">
          <strong>
            {result.kind === "admitted" && "Admitted"}
            {result.kind === "used" && "Already used"}
            {result.kind === "unknown" && "Not valid"}
            {result.kind === "error" && "Couldn't check"}
          </strong>
          {result.ticket && (
            <span className="ticketResultMeta">
              {result.ticket.productTitle}
              {result.ticket.customerName ? ` · ${result.ticket.customerName}` : ""}
              {result.kind === "used" && result.ticket.redeemedAt
                ? ` · first admitted ${new Date(result.ticket.redeemedAt).toLocaleString()}`
                : ""}
            </span>
          )}
          {result.message && <span className="ticketResultMeta">{result.message}</span>}
          {result.kind === "admitted" && (
            <button
              type="button"
              className="ticketUndo"
              onClick={() => setConfirmingUndo(true)}
              disabled={undoing}
            >
              {undoing ? "Undoing…" : "Undo — that was a mis-scan"}
            </button>
          )}
        </div>
      )}

      {tickets === null ? (
        !error && <CircularProgress size={28} />
      ) : tickets.length === 0 ? (
        <p className="storeSetupEmpty">
          No tickets yet. They&apos;re created automatically when someone buys an
          event listing.
        </p>
      ) : (
        <>
          <div className="ticketFilters">
            {[
              ["ALL", `All ${counts.all}`],
              ["VALID", `Unused ${counts.valid}`],
              ["REDEEMED", `Used ${counts.redeemed}`],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={filter === value ? "isActive" : ""}
                onClick={() => setFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>

          <table className="storeSetupTable storeSetupTicketsTable">
            <thead>
              <tr>
                <th className="storeSetupTitleCol">Ticket</th>
                <th className="storeSetupTypeCol">Status</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((t) => (
                <tr key={t.id}>
                  <td className="storeSetupTitleCol" data-label="">
                    <div className="ticketTitle">{t.productTitle}</div>
                    {t.customerName && <div className="storeSetupOrderMeta">{t.customerName}</div>}
                    {t.customerEmail && (
                      <div className="storeSetupOrderMeta">{t.customerEmail}</div>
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
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      <ConfirmDialog
        open={confirmingUndo}
        title="Undo this admission?"
        message="This un-admits the guest — only do this if the scan really was a mistake."
        confirmLabel="Undo"
        confirmColor="error"
        busy={undoing}
        onConfirm={handleUndo}
        onClose={() => setConfirmingUndo(false)}
      />
    </div>
  );
};

export default TicketsList;
