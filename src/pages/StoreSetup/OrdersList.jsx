import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Alert, CircularProgress } from "@mui/material";
import { fetchMyOrders, markOrderDelivered } from "../../api/storeApi";
import { selectCurrentUser } from "../../redux/authSlice";
import { markOrdersSeen } from "../../lib/orderNotifications";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";

const deliveryAddressOf = (o) =>
  [o.deliveryAddress, o.deliveryCity, o.deliveryProvince, o.deliveryCountry]
    .filter(Boolean)
    .join(", ");

const OrdersList = () => {
  const currentUser = useSelector(selectCurrentUser);
  const [orders, setOrders] = useState(null); // null = still loading
  const [totalCount, setTotalCount] = useState(0);
  const [error, setError] = useState(null);
  const [deliveringId, setDeliveringId] = useState(null);
  // Marking delivered is one-way — there's no "undo" route, and the
  // server now guards against a second call quietly overwriting the
  // original deliveredAt (see order.controller.js's markDelivered). But
  // that guard doesn't help a merchant who genuinely meant to click
  // something else; nothing here previously asked "are you sure" before
  // an action with no recovery path.
  const [pendingDeliver, setPendingDeliver] = useState(null); // the order object, or null

  const load = () => {
    setError(null);
    fetchMyOrders()
      .then(({ orders: data, totalCount: total }) => {
        setOrders(data);
        setTotalCount(total);
        // Viewing this list is what clears the account icon's badge —
        // see lib/orderNotifications.js.
        markOrdersSeen(currentUser?.id);
      })
      .catch((err) => setError(err.message || "Could not load your orders."));
  };

  useEffect(load, []);

  const handleMarkDelivered = async () => {
    if (!pendingDeliver) return;
    const id = pendingDeliver.id;
    setDeliveringId(id);
    try {
      const updated = await markOrderDelivered(id);
      setOrders((prev) => prev.map((o) => (o.id === id ? updated : o)));
    } catch (err) {
      setError(err?.response?.data?.message || "Could not mark that order delivered.");
    } finally {
      setDeliveringId(null);
      setPendingDeliver(null);
    }
  };

  return (
    <div className="storeSetupPanel">
      <div className="storeSetupPanelHeader">
        <h2>Orders</h2>
      </div>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {/* orders is capped at 200 (newest first) server-side — without
          this, a store past that count had its older order history
          silently and permanently inaccessible through this list, with
          nothing telling the merchant it was incomplete. */}
      {orders !== null && totalCount > orders.length && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Showing your {orders.length} most recent orders of {totalCount} total. Older orders
          aren't shown here yet — contact us if you need one from further back.
        </Alert>
      )}

      {orders === null ? (
        // Only still loading if nothing has failed — a failed load leaves
        // `orders` null forever, which otherwise spins under the error.
        !error && <CircularProgress size={28} />
      ) : orders.length === 0 ? (
        <p className="storeSetupEmpty">
          No orders yet. They'll show up here as soon as a buyer checks out.
        </p>
      ) : (
        <table className="storeSetupTable storeSetupOrdersTable">
          <thead>
            <tr>
              <th className="storeSetupOrderCol">Order</th>
              <th className="storeSetupTitleCol">Customer</th>
              <th className="storeSetupPriceCol">Total (USDC)</th>
              <th className="storeSetupTypeCol">Status</th>
              <th className="storeSetupActionsCol"></th>
            </tr>
          </thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id}>
                <td className="storeSetupOrderCol" data-label="Order">
                  <div className="storeSetupOrderId">{o.externalOrderId}</div>
                  <div className="storeSetupOrderMeta">
                    {new Date(o.createdAt).toLocaleString()}
                  </div>
                  <div className="storeSetupOrderItems">
                    {(o.items || [])
                      .map((it) => `${it.quantity}× ${it.title || `#${it.productId}`}`)
                      .join(", ")}
                  </div>
                  {o.txSignature && (
                    <div className="storeSetupOrderTx" title={o.txSignature}>
                      Tx:{" "}
                      <a
                        href={`https://solscan.io/tx/${o.txSignature}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {o.txSignature.slice(0, 12)}…{o.txSignature.slice(-6)}
                      </a>
                    </div>
                  )}
                </td>
                <td className="storeSetupTitleCol" data-label="Customer">
                  <div>{o.customerName || "—"}</div>
                  {o.customerEmail && <div className="storeSetupOrderMeta">{o.customerEmail}</div>}
                  {/* Orders placed before delivery details were collected have
                      no address at all — rendering the div regardless left an
                      empty line inside every such card. */}
                  {deliveryAddressOf(o) && (
                    <div className="storeSetupOrderMeta">{deliveryAddressOf(o)}</div>
                  )}
                </td>
                <td className="storeSetupPriceCol" data-label="Total">
                  {o.totalAmount != null ? `$${Number(o.totalAmount).toFixed(2)}` : "—"}
                </td>
                <td className="storeSetupTypeCol" data-label="">
                  <span
                    className={`storeSetupTypeBadge storeSetupStatusBadge--${o.status.toLowerCase()}`}
                  >
                    {o.status === "DELIVERED" ? "Delivered" : "Placed"}
                  </span>
                </td>
                <td
                  className={`storeSetupRowActions${
                    o.status !== "DELIVERED" ? " storeSetupRowActions--filled" : ""
                  }`}
                  data-label=""
                >
                  {o.status !== "DELIVERED" && (
                    <button
                      type="button"
                      className="storeSetupMarkDeliveredBtn"
                      onClick={() => setPendingDeliver(o)}
                      disabled={deliveringId === o.id}
                    >
                      {deliveringId === o.id ? "Marking…" : "Mark delivered"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <ConfirmDialog
        open={Boolean(pendingDeliver)}
        title="Mark this order delivered?"
        message="This can't be undone — there's no way to mark it back to Placed afterward."
        confirmLabel="Mark delivered"
        confirmColor="primary"
        busy={deliveringId != null}
        onConfirm={handleMarkDelivered}
        onClose={() => setPendingDeliver(null)}
      />
    </div>
  );
};

export default OrdersList;
