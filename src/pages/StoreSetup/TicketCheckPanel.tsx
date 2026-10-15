import TicketScanner from "../../components/TicketScanner/TicketScanner";
import { screeningLabel } from "../../lib/cinema";
import { ticketStageLabel } from "../../lib/eventStage";
import type { FormEvent } from "react";

interface TicketCheckResult {
  kind: "admitted" | "used" | "unknown" | "error";
  message?: string;
  ticket?: {
    productTitle?: string;
    cinema?: { auditorium?: string } | null;
    eventDate?: string | null;
    customerName?: string | null;
    redeemedAt?: string | null;
    eventStage?: string | null;
    admissionKind?: string | null;
  };
}

interface TicketCheckPanelProps {
  handleCheck: (event: FormEvent<HTMLFormElement>) => void;
  codeInput: string;
  setCodeInput: (value: string) => void;
  scanSupported: boolean;
  scannerOpen: boolean;
  setScannerOpen: (open: boolean) => void;
  handleScanned: (value: string) => void;
  checking: boolean;
  result: TicketCheckResult | null;
  setConfirmingUndo: (open: boolean) => void;
  undoing: boolean;
}

export default function TicketCheckPanel({
  handleCheck,
  codeInput,
  setCodeInput,
  scanSupported,
  scannerOpen,
  setScannerOpen,
  handleScanned,
  checking,
  result,
  setConfirmingUndo,
  undoing,
}: TicketCheckPanelProps) {
  return (
    <>
      <form className="ticketCheck" onSubmit={handleCheck}>
        <label htmlFor="ticketCode">Check a ticket</label>
        <div className="ticketCheckRow">
          <input
            id="ticketCode"
            value={codeInput}
            onChange={(event) => setCodeInput(event.target.value)}
            placeholder="Scan the QR or type the code"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck="false"
          />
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
    </>
  );
}
