import {
  archiveUsedTickets,
  archiveUnusedTickets,
  restoreArchivedTickets,
  fetchTicketByCode,
  fetchTicketHistory,
  redeemTicket,
  unredeemTicket,
} from "../../api/storeApi";
import { asApiError } from "../../lib/apiErrorMessage";

/** Enough of a ticket to show and to undo an admission. */
export type TicketSummary = { code?: string; [key: string]: unknown };

export type TicketCheckResult =
  | { kind: "admitted"; message: string; ticket: TicketSummary }
  | { kind: "used"; message?: string; ticket?: TicketSummary }
  | { kind: "unknown"; message: string }
  | { kind: "error"; message: string; ticket?: TicketSummary };

export type TicketHistoryState = {
  loading: boolean;
  events: Awaited<ReturnType<typeof fetchTicketHistory>> | null;
  error: string | null;
} | null;

export interface TicketActionOptions {
  eventFilter: string;
  checking: boolean;
  setChecking: (value: boolean) => void;
  setResult: (value: TicketCheckResult | null) => void;
  setCodeInput: (value: string) => void;
  load: () => void;
  setEventMismatch: (
    value: { code: string; ticket: TicketSummary } | null,
  ) => void;
  eventMismatch: { code: string; ticket: TicketSummary } | null;
  setAdmittingAnyway: (value: boolean) => void;
  openHistoryCode: string | number | null;
  setOpenHistoryCode: (value: string | number | null) => void;
  historyRequestRef: { current: number };
  setHistoryState: (value: TicketHistoryState) => void;
  setScannerOpen: (value: boolean) => void;
  result: TicketCheckResult | null;
  undoing: boolean;
  setUndoing: (value: boolean) => void;
  setConfirmingUndo: (value: boolean) => void;
  setArchiving: (value: boolean) => void;
  setPage: (value: number) => void;
  setError: (value: string | null) => void;
  setConfirmingArchive: (value: boolean) => void;
  codeInput: string;
}

/** @param {any} options @param {"used"|"unused"|"restore"} archive */
async function clearTicketBatch(
  options: TicketActionOptions,
  archive: "used" | "unused" | "restore",
) {
  options.setArchiving(true);
  try {
    if (archive === "unused") await archiveUnusedTickets();
    else if (archive === "used") await archiveUsedTickets();
    else await restoreArchivedTickets();
    options.setPage(1);
    options.load();
  } catch (err) {
    const error = asApiError(err);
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
function toggleTicketHistory(
  options: TicketActionOptions,
  id: string | number,
) {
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
      const error = asApiError(err);
      if (request === options.historyRequestRef.current)
        options.setHistoryState({
          loading: false,
          events: null,
          error: error?.response?.data?.message || "Could not load history.",
        });
    });
}

/** @param {any} options */
export default function useTicketActions(options: TicketActionOptions) {
  /** @param {string} code */
  const admit = async (code: string) => {
    options.setChecking(true);
    options.setResult(null);
    try {
      const res = await (options.eventFilter === "ALL"
        ? redeemTicket(code)
        : redeemTicket(code, options.eventFilter));
      options.setResult({
        kind: "admitted",
        message: res.message as string,
        ticket: res.data as TicketSummary,
      });
      options.setCodeInput("");
      options.load();
    } catch (err) {
      const error = asApiError(err);
      const status = error?.response?.status;
      const data = error?.response?.data;
      if (status === 409 && data?.code?.startsWith("CINEMA_")) {
        options.setResult({ kind: "error", message: data.message ?? "" });
      } else if (status === 409 && data?.code === "ORDER_REFUNDED") {
        options.setResult({ kind: "error", message: data.message ?? "" });
      } else if (status === 409) {
        options.setResult({
          kind: "used",
          message: data?.message,
          ticket: data?.data as TicketSummary | undefined,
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
  const checkCode = async (raw: string) => {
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
  const handleCheck = (event: import("react").FormEvent) => {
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
  const handleScanned = (value: string) => {
    options.setScannerOpen(false);
    void checkCode(value);
  };
  const handleUndo = async () => {
    const ticketCode =
      options.result && "ticket" in options.result
        ? options.result.ticket?.code
        : undefined;
    if (!ticketCode || options.undoing) return;
    options.setUndoing(true);
    try {
      await unredeemTicket(ticketCode);
      options.load();
      options.setResult(null);
    } catch (err) {
      const error = asApiError(err);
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
    toggleHistory: (id: string | number) => toggleTicketHistory(options, id),
    handleScanned,
    handleUndo,
    handleClearUsed: () => clearTicketBatch(options, "used"),
    handleClearUnused: () => clearTicketBatch(options, "unused"),
    handleRestoreArchived: () => clearTicketBatch(options, "restore"),
  };
}
