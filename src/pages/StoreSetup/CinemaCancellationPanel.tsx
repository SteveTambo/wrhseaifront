import React, { useState } from "react";
import {
  cancelCinemaScreening,
  recordCinemaRefund,
  type CinemaRefundOrder,
} from "../../api/cinemaApi";

export default function CinemaCancellationPanel({
  productId,
}: {
  productId: string;
}) {
  const [confirmed, setConfirmed] = useState(false);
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
    <section className="formSection" aria-label="Screening cancellation">
      <h2>Cancel screening</h2>
      <p>
        Stops sales and admission and queues notices for paid buyers. You must
        send refunds from your own wallet. This action records no automatic
        payment.
      </p>
      <label>
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(event) => setConfirmed(event.target.checked)}
          disabled={busy}
        />{" "}
        I will arrange refunds for paid orders.
      </label>
      <button type="button" disabled={!confirmed || busy} onClick={cancel}>
        {orders ? "Refresh refund list" : "Cancel screening"}
      </button>
      {error && <p role="alert">{error}</p>}
      {orders && (
        <>
          <p>
            Screening cancelled. Payments still in progress will be added to
            this list when they settle.
          </p>
          {orders.length === 0 && <p>No paid orders recorded yet.</p>}
          {orders.map((order) => (
            <div className="item" key={order.id}>
              <strong>Order {order.reference}</strong>
              <p>
                {order.customerName} · {order.netAmountUsdc.toFixed(2)} USDC
                net. Check the original payment receipt before refunding,
                including its paid currency and charges.
              </p>
              {order.refunded ? (
                <p>Merchant-confirmed refund recorded</p>
              ) : (
                <>
                  <label htmlFor={`cinema-refund-${order.id}`}>
                    Transaction signature / hash after you have refunded the
                    buyer
                  </label>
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
                    disabled={busy || !signatures[order.id]?.trim()}
                    onClick={() => refund(order)}
                  >
                    Record completed refund
                  </button>
                </>
              )}
            </div>
          ))}
        </>
      )}
    </section>
  );
}
