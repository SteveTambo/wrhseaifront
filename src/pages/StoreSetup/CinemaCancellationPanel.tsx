import React, { useState } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
import {
  cancelCinemaScreening,
  recordCinemaRefund,
  type CinemaRefundOrder,
} from "../../api/cinemaApi";
import "./CinemaCancellationPanel.scss";

function CinemaRefundRows({
  orders,
  signatures,
  busy,
  setSignatures,
  refund,
}: {
  orders: CinemaRefundOrder[];
  signatures: Record<number, string>;
  busy: boolean;
  setSignatures: React.Dispatch<React.SetStateAction<Record<number, string>>>;
  refund: (order: CinemaRefundOrder) => Promise<void>;
}) {
  const { t } = useTranslation();
  return (
    <>
      {orders.map((order) => (
        <div className="cinemaRefund" key={order.id}>
          <div className="cinemaRefundTop">
            <strong>
              {t("merchant.cinemaCancellationPanel.order")} {order.reference}
            </strong>
            <span className="cinemaRefundAmount">
              {order.netAmountUsdc.toFixed(2)}{" "}
              {t("merchant.cinemaCancellationPanel.usdcNet")}
            </span>
          </div>
          <p>
            {order.customerName || t("merchant.cinemaCancellationPanel.buyer")}
            {t(
              "merchant.cinemaCancellationPanel.checkTheOriginalPaymentReceipt",
            )}
          </p>
          {order.refunded ? (
            <span className="cinemaRefundDone">
              {t(
                "merchant.cinemaCancellationPanel.merchantConfirmedRefundRecorded",
              )}
            </span>
          ) : order.refundPending ? (
            <span role="status">
              {t("merchant.cinemaCancellationPanel.escrowRefundPending")}
            </span>
          ) : order.settlementMode === "escrow" ? (
            <button
              type="button"
              className="cinemaRefundButton"
              disabled={busy}
              onClick={() => refund(order)}
            >
              {t("merchant.cinemaCancellationPanel.requestEscrowRefund")}
            </button>
          ) : (
            <>
              <label htmlFor={`cinema-refund-${order.id}`}>
                {t(
                  "merchant.cinemaCancellationPanel.transactionSignatureHashAfterYou",
                )}
              </label>
              <div className="cinemaRefundRow">
                <input
                  id={`cinema-refund-${order.id}`}
                  value={signatures[order.id] || ""}
                  onChange={(event) =>
                    setSignatures((current) => ({
                      ...current,
                      [order.id]: event.target.value,
                    }))
                  }
                  disabled={busy}
                />
                <button
                  type="button"
                  className="cinemaRefundButton"
                  disabled={busy || !signatures[order.id]?.trim()}
                  onClick={() => refund(order)}
                >
                  {t("merchant.cinemaCancellationPanel.recordRefund")}
                </button>
              </div>
            </>
          )}
        </div>
      ))}
    </>
  );
}

export default function CinemaCancellationPanel({
  productId,
}: {
  productId: string;
}) {
  const { t } = useTranslation();
  const [asking, setAsking] = useState(false);
  const [orders, setOrders] = useState<CinemaRefundOrder[] | null>(null);
  const [signatures, setSignatures] = useState<Record<number, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const cancel = async () => {
    setBusy(true);
    setError("");
    try {
      setOrders(await cancelCinemaScreening(productId));
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : t("merchant.cinemaCancellationPanel.couldNotCancelScreening"),
      );
    } finally {
      setBusy(false);
      setAsking(false);
    }
  };
  const refund = async (order: CinemaRefundOrder) => {
    setBusy(true);
    setError("");
    try {
      await recordCinemaRefund(order.id, signatures[order.id]?.trim() || "");
      setOrders(
        (current) =>
          current?.map((row) =>
            row.id === order.id
              ? {
                  ...row,
                  refunded: row.settlementMode !== "escrow",
                  refundPending: row.settlementMode === "escrow",
                }
              : row,
          ) || null,
      );
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : t("merchant.cinemaCancellationPanel.couldNotRecordRefund"),
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <section
      className="cinemaCancel"
      aria-label={t("merchant.cinemaCancellationPanel.screeningCancellation")}
    >
      <div className="cinemaCancelHead">
        <h2>{t("merchant.cinemaCancellationPanel.cancelScreening")}</h2>
        {orders && (
          <span className="cinemaCancelBadge">
            {t("merchant.cinemaCancellationPanel.cancelled")}
          </span>
        )}
      </div>
      <p className="cinemaCancelText">
        {t("merchant.cinemaCancellationPanel.stopsTicketSalesAndAdmission")}
      </p>
      <button
        type="button"
        className="cinemaCancelButton"
        disabled={busy}
        onClick={() => (orders ? cancel() : setAsking(true))}
      >
        {orders
          ? t("merchant.cinemaCancellationPanel.refreshRefundList")
          : t("merchant.cinemaCancellationPanel.cancelScreening")}
      </button>
      {error && (
        <p className="cinemaCancelError" role="alert">
          {error}
        </p>
      )}
      <ConfirmDialog
        open={asking}
        title={t("merchant.cinemaCancellationPanel.cancelThisScreening")}
        message={t("merchant.cinemaCancellationPanel.cancelConfirm")}
        confirmLabel={t("merchant.cinemaCancellationPanel.cancelScreening")}
        cancelLabel={t("merchant.cinemaCancellationPanel.keepScreening")}
        busy={busy}
        onConfirm={cancel}
        onClose={() => setAsking(false)}
      />
      {orders && (
        <div className="cinemaRefunds">
          <p className="cinemaCancelNote">
            {t("merchant.cinemaCancellationPanel.cancelExplanation")}
          </p>
          {orders.length === 0 && (
            <p className="cinemaCancelNote">
              {t("merchant.cinemaCancellationPanel.noPaidOrdersRecordedYet")}
            </p>
          )}
          <CinemaRefundRows
            orders={orders}
            signatures={signatures}
            busy={busy}
            setSignatures={setSignatures}
            refund={refund}
          />
        </div>
      )}
    </section>
  );
}
