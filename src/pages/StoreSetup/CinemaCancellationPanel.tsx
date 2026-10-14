import React, { useState } from "react";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
import {
  cancelCinemaScreening,
  recordCinemaRefund,
  type CinemaRefundOrder,
} from "../../api/cinemaApi";
import "./CinemaCancellationPanel.scss";

export default function CinemaCancellationPanel({
  productId,
}: {
  productId: string;
}) {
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
        error instanceof Error ? error.message : "Could not cancel screening.",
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
            row.id === order.id ? { ...row, refunded: true } : row,
          ) || null,
      );
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Could not record refund.",
      );
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="cinemaCancel" aria-label="Screening cancellation">
      <div className="cinemaCancelHead">
        <h2>Cancel screening</h2>
        {orders && <span className="cinemaCancelBadge">Cancelled</span>}
      </div>
      <p className="cinemaCancelText">
        Stops ticket sales and admission and emails every paid buyer. WRHSE
        never holds anyone&apos;s money, so you refund buyers from your own
        wallet and record each refund here.
      </p>
      <button
        type="button"
        className="cinemaCancelButton"
        disabled={busy}
        onClick={() => (orders ? cancel() : setAsking(true))}
      >
        {orders ? "Refresh refund list" : "Cancel screening"}
      </button>
      {error && (
        <p className="cinemaCancelError" role="alert">
          {error}
        </p>
      )}
      <ConfirmDialog
        open={asking}
        title="Cancel this screening?"
        message="Ticket sales and admission stop now and every paid buyer is emailed. This can't be undone. You will refund buyers yourself from your own wallet."
        confirmLabel="Cancel screening"
        cancelLabel="Keep screening"
        busy={busy}
        onConfirm={cancel}
        onClose={() => setAsking(false)}
      />
      {orders && (
        <div className="cinemaRefunds">
          <p className="cinemaCancelNote">
            Screening cancelled. Payments still in progress will be added to
            this list when they settle.
          </p>
          {orders.length === 0 && (
            <p className="cinemaCancelNote">No paid orders recorded yet.</p>
          )}
          {orders.map((order) => (
            <div className="cinemaRefund" key={order.id}>
              <div className="cinemaRefundTop">
                <strong>Order {order.reference}</strong>
                <span className="cinemaRefundAmount">
                  {order.netAmountUsdc.toFixed(2)} USDC net
                </span>
              </div>
              <p>
                {order.customerName || "Buyer"}. Check the original payment
                receipt before refunding, including its paid currency and
                charges.
              </p>
              {order.refunded ? (
                <span className="cinemaRefundDone">
                  Merchant-confirmed refund recorded
                </span>
              ) : (
                <>
                  <label htmlFor={`cinema-refund-${order.id}`}>
                    Transaction signature / hash after you have refunded the
                    buyer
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
                      Record refund
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
