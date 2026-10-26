import TicketScanner from "../../components/TicketScanner/TicketScanner";
import { formatEventDate } from "../../lib/formatEventDate";
import i18n, { useTranslation } from "../../i18n";
import "../../i18n/lazy";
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
  const { t } = useTranslation();
  return (
    <>
      <form className="ticketCheck" onSubmit={handleCheck}>
        <label htmlFor="ticketCode">
          {t("merchant.ticketCheckPanel.checkATicket")}
        </label>
        <div className="ticketCheckRow">
          <input
            id="ticketCode"
            value={codeInput}
            onChange={(event) => setCodeInput(event.target.value)}
            placeholder={t("merchant.ticketCheckPanel.scanTheQrOrType")}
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
              {t("merchant.ticketCheckPanel.scan")}
            </button>
          )}
          <button type="submit" disabled={checking || !codeInput.trim()}>
            {checking
              ? t("merchant.ticketCheckPanel.checking")
              : t("merchant.ticketCheckPanel.admit")}
          </button>
        </div>
        <p className="ticketCheckHint">
          {scanSupported
            ? t("merchant.ticketCheckPanel.tapScanToUseThe")
            : t("merchant.ticketCheckPanel.aScannerPastesTheWhole")}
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
            {result.kind === "admitted" &&
              t("merchant.ticketCheckPanel.admitted")}
            {result.kind === "used" &&
              t("merchant.ticketCheckPanel.alreadyUsed")}
            {result.kind === "unknown" &&
              t("merchant.ticketCheckPanel.notValid")}
            {result.kind === "error" &&
              t("merchant.ticketCheckPanel.couldnTCheck")}
          </strong>
          {result.ticket && (
            <span className="ticketResultMeta">
              {result.ticket.productTitle}
              {result.ticket.cinema
                ? ` · ${screeningLabel(result.ticket.cinema)} · ${result.ticket.cinema.auditorium}`
                : i18n.t("merchantMsg.ticketStage", {
                    stage: ticketStageLabel(result.ticket),
                  })}
              {!result.ticket.cinema && result.ticket.eventDate
                ? i18n.t("merchantMsg.eventEnds", {
                    date: formatEventDate(result.ticket.eventDate),
                  })
                : ""}
              {result.ticket.customerName
                ? ` · ${result.ticket.customerName}`
                : ""}
              {result.kind === "used" && result.ticket.redeemedAt
                ? i18n.t("merchantMsg.firstAdmitted", {
                    date: new Date(result.ticket.redeemedAt).toLocaleString(),
                  })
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
              {undoing
                ? t("merchant.ticketCheckPanel.undoing")
                : t("merchant.ticketCheckPanel.undoThatWasAMis")}
            </button>
          )}
        </div>
      )}
    </>
  );
}
