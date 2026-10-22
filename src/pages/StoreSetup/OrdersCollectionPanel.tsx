import React from "react";
import i18n, { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import TicketScanner from "../../components/TicketScanner/TicketScanner";
import { resultTone, itemsSummaryOf } from "./ordersListUtils";
import type { MerchantOrder } from "./ordersListUtils";

interface OrdersCollectionPanelProps {
  codeInput: string;
  setCodeInput: (value: string) => void;
  collecting: boolean;
  scanSupported: boolean;
  onCollect: (event: React.FormEvent<HTMLFormElement>) => void;
  scannerOpen: boolean;
  setScannerOpen: (open: boolean) => void;
  onScanned: (value: string) => void;
  result: {
    kind: "collected" | "already" | "unknown" | "error";
    order?: MerchantOrder;
    message?: string;
  } | null;
}

function OrdersCollectionPanel(props: OrdersCollectionPanelProps) {
  const { t } = useTranslation();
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
        <label htmlFor="collectionCode">
          {t("merchant.ordersCollectionPanel.collectAnOrder")}
        </label>
        <div className="ticketCheckRow">
          <input
            id="collectionCode"
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            placeholder={t("merchant.ordersCollectionPanel.scanTheQrOrType")}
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
              {t("merchant.ordersCollectionPanel.scan")}
            </button>
          )}
          <button type="submit" disabled={collecting || !codeInput.trim()}>
            {collecting
              ? t("merchant.ordersCollectionPanel.checking")
              : t("merchant.ordersCollectionPanel.collect")}
          </button>
        </div>
        <p className="ticketCheckHint">
          {scanSupported
            ? t("merchant.ordersCollectionPanel.tapScanToReadThe")
            : t("merchant.ordersCollectionPanel.theQrOnTheBuyer")}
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
            {result.kind === "collected" &&
              t("merchant.ordersCollectionPanel.collected")}
            {result.kind === "already" &&
              t("merchant.ordersCollectionPanel.alreadyCollected")}
            {result.kind === "unknown" &&
              t("merchant.ordersCollectionPanel.notValid")}
            {result.kind === "error" &&
              t("merchant.ordersCollectionPanel.couldnTCheck")}
          </strong>
          {result.order && (
            <span className="ticketResultMeta">
              {result.order.externalOrderId}
              {result.order.customerName
                ? ` · ${result.order.customerName}`
                : ""}
              {result.kind === "already" && result.order.deliveredAt
                ? i18n.t("merchantMsg.firstCollected", {
                    date: new Date(result.order.deliveredAt).toLocaleString(),
                  })
                : ""}
            </span>
          )}
          {(result.order?.items?.length ?? 0) > 0 && (
            <span className="ticketResultMeta">
              {itemsSummaryOf(result.order?.items)}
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
