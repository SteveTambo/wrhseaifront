import React from "react";
import TicketScanner from "../../components/TicketScanner/TicketScanner";
import { resultTone, itemsSummaryOf } from "./ordersListUtils";

/** @param {{codeInput: string, setCodeInput: (value: string) => void, collecting: boolean, scanSupported: boolean, onCollect: (event: React.FormEvent<HTMLFormElement>) => void, scannerOpen: boolean, setScannerOpen: (open: boolean) => void, onScanned: (value: string) => void, result: {kind: "collected" | "already" | "unknown" | "error", order?: any, message?: string} | null}} props */
function OrdersCollectionPanel(props) {
  const {
    codeInput,
    setCodeInput,
    collecting,
    scanSupported,
    onCollect,
    scannerOpen,
    setScannerOpen,
    onScanned,
    result,
  } = props;
  return (
    <>
      {/* First thing on the page, for the same reason the door's check box
          is first on TicketsList: a buyer is standing there, and the
          answer needs to arrive in under a second. */}
      <form className="ticketCheck" onSubmit={onCollect}>
        <label htmlFor="collectionCode">Collect an order</label>
        <div className="ticketCheckRow">
          <input
            id="collectionCode"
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
              disabled={collecting}
            >
              Scan
            </button>
          )}
          <button type="submit" disabled={collecting || !codeInput.trim()}>
            {collecting ? "Checking…" : "Collect"}
          </button>
        </div>
        <p className="ticketCheckHint">
          {scanSupported
            ? "Tap Scan to read the QR on the buyer's receipt, or type the code. A scanner gun pasting the whole link works too."
            : "The QR on the buyer's receipt, or the code printed under it. A scanner pastes the whole link. That works too."}
        </p>
      </form>

      <TicketScanner
        open={scannerOpen}
        onDetected={onScanned}
        onClose={() => setScannerOpen(false)}
      />

      {result && (
        <div
          className={`ticketResult ticketResult--${resultTone[result.kind]}`}
          role="status"
        >
          <strong>
            {result.kind === "collected" && "Collected"}
            {result.kind === "already" && "Already collected"}
            {result.kind === "unknown" && "Not valid"}
            {result.kind === "error" && "Couldn't check"}
          </strong>
          {result.order && (
            <span className="ticketResultMeta">
              {result.order.externalOrderId}
              {result.order.customerName
                ? ` · ${result.order.customerName}`
                : ""}
              {result.kind === "already" && result.order.deliveredAt
                ? ` · first collected ${new Date(result.order.deliveredAt).toLocaleString()}`
                : ""}
            </span>
          )}
          {result.order?.items?.length > 0 && (
            <span className="ticketResultMeta">
              {itemsSummaryOf(result.order.items)}
            </span>
          )}
          {result.message && (
            <span className="ticketResultMeta">{result.message}</span>
          )}
        </div>
      )}
    </>
  );
}

export default OrdersCollectionPanel;
