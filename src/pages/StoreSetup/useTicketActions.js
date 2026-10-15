import {
  archiveUsedTickets,
  archiveUnusedTickets,
  restoreArchivedTickets,
  fetchTicketByCode,
  fetchTicketHistory,
  redeemTicket,
  unredeemTicket,
} from "../../api/storeApi";

/** @param {any} options @param {"used"|"unused"|"restore"} archive */
async function clearTicketBatch(options, archive) {
  options.setArchiving(true);
  try {
    if (archive === "unused") await archiveUnusedTickets();
    else if (archive === "used") await archiveUsedTickets();
    else await restoreArchivedTickets();
    options.setPage(1);
    options.load();
  } catch (err) {
    const error = /** @type {any} */ (err);
    const message =
      archive === "unused"
        ? "Could not clear unused tickets."
        : archive === "used"
          ? "Could not clear used tickets."
          : "Could not restore archived tickets.";
    options.setError(error?.response?.data?.message || message);
  } finally {
    options.setArchiving(false);
    options.setConfirmingArchive(false);
  }
}

/** @param {any} options @param {string|number} id */
function toggleTicketHistory(options, id) {
  const request = ++options.historyRequestRef.current;
  if (options.openHistoryCode === id) {
    options.setOpenHistoryCode(null);
    return;
  }
  options.setOpenHistoryCode(id);
  options.setHistoryState({ loading: true, events: null, error: null });
  fetchTicketHistory(String(id))
    .then((events) => {
      if (request === options.historyRequestRef.current)
        options.setHistoryState({ loading: false, events, error: null });
    })
    .catch((err) => {
      const error = /** @type {any} */ (err);
      if (request === options.historyRequestRef.current)
        options.setHistoryState({
          loading: false,
          events: null,
          error: error?.response?.data?.message || "Could not load history.",
        });
    });
}

/** @param {any} options */
export default function useTicketActions(options) {
  /** @param {string} code */
  const admit = async (code) => {
    options.setChecking(true);
    options.setResult(null);
    try {
      const res = await (options.eventFilter === "ALL"
        ? redeemTicket(code)
        : redeemTicket(code, options.eventFilter));
      options.setResult({
        kind: "admitted",
        message: res.message,
        ticket: res.data,
      });
      options.setCodeInput("");
      options.load();
    } catch (err) {
      const error = /** @type {any} */ (err);
      const status = error?.response?.status;
      const data = error?.response?.data;
      if (status === 409 && data?.code?.startsWith("CINEMA_")) {
        options.setResult({ kind: "error", message: data.message });
      } else if (status === 409 && data?.code === "ORDER_REFUNDED") {
        options.setResult({ kind: "error", message: data.message });
      } else if (status === 409) {
        options.setResult({
          kind: "used",
          message: data?.message,
          ticket: data?.data,
        });
        options.load();
      } else if (status === 404) {
        options.setResult({
          kind: "unknown",
          message: data?.message || "Not a valid ticket.",
        });
      } else {
        options.setResult({
          kind: "error",
          message: data?.message || "Could not check that ticket.",
        });
      }
    } finally {
      options.setChecking(false);
    }
  };

  /** @param {string} raw */
  const checkCode = async (raw) => {
    if (options.checking) return;
    const value = raw.trim();
    const match = value.match(/\/verify\/([^/?#\s]+)/);
    const code = match ? match[1] : value;
    if (!code) {
      options.setResult({
        kind: "unknown",
        message: "That didn't look like a valid ticket code.",
      });
      return;
    }
    if (options.eventFilter !== "ALL") {
      options.setChecking(true);
      try {
        const ticket = await fetchTicketByCode(code);
        if (String(ticket.productId) !== String(options.eventFilter)) {
          options.setChecking(false);
          if (ticket.admissionKind === "CINEMA" || ticket.cinema) {
            options.setResult({
              kind: "error",
              message:
                "This ticket is for a different screening. Select its screening before scanning again.",
              ticket,
            });
            return;
          }
          options.setEventMismatch({ code, ticket });
          return;
        }
      } catch {
        // An unavailable lookup falls through to admission, which gives the authoritative result.
      }
      options.setChecking(false);
    }
    await admit(code);
  };

  /** @param {import("react").FormEvent} event */
  const handleCheck = (event) => {
    event.preventDefault();
    void checkCode(options.codeInput);
  };
  const handleAdmitAnyway = async () => {
    if (!options.eventMismatch) return;
    options.setAdmittingAnyway(true);
    try {
      await admit(options.eventMismatch.code);
    } finally {
      options.setAdmittingAnyway(false);
      options.setEventMismatch(null);
    }
  };
  /** @param {string|number} id */
  /** @param {string} value */
  const handleScanned = (value) => {
    options.setScannerOpen(false);
    void checkCode(value);
  };
  const handleUndo = async () => {
    if (!options.result?.ticket?.code || options.undoing) return;
    options.setUndoing(true);
    try {
      await unredeemTicket(options.result.ticket.code);
      options.load();
      options.setResult(null);
    } catch (err) {
      const error = /** @type {any} */ (err);
      options.setResult({
        kind: "error",
        message:
          error?.response?.data?.message || "Could not reopen that ticket.",
      });
    } finally {
      options.setUndoing(false);
      options.setConfirmingUndo(false);
    }
  };
  return {
    checkCode,
    handleCheck,
    handleAdmitAnyway,
    toggleHistory: (/** @type {string|number} */ id) =>
      toggleTicketHistory(options, id),
    handleScanned,
    handleUndo,
    handleClearUsed: () => clearTicketBatch(options, "used"),
    handleClearUnused: () => clearTicketBatch(options, "unused"),
    handleRestoreArchived: () => clearTicketBatch(options, "restore"),
  };
}
