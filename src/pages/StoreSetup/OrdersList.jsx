import React, { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Alert, CircularProgress, Pagination } from "@mui/material";
import { archiveDeliveredOrders, fetchMyOrders, markOrderDelivered } from "../../api/storeApi";
import { selectCurrentUser } from "../../redux/authSlice";
import { markOrdersSeen } from "../../lib/orderNotifications";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";

const PAGE_SIZE = 25;
// Waits for a pause in typing before actually querying — a fetch on
// every keystroke would fire a request per character for no benefit,
// since nobody reads the result of a search for "S", "Sa", "Sam" on the
// way to typing "Sam".
const SEARCH_DEBOUNCE_MS = 350;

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

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [confirmingArchive, setConfirmingArchive] = useState(false);
  const [archiving, setArchiving] = useState(false);

  // Debounce the typed search into the value that actually drives the
  // fetch below, and drop back to page 1 whenever the search changes —
  // staying on page 4 of a new, much shorter result set would just show
  // an empty page.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const load = () => {
    setError(null);
    fetchMyOrders({ page, pageSize: PAGE_SIZE, search })
      .then(({ orders: data, totalCount: total }) => {
        setOrders(data);
        setTotalCount(total);
        // Viewing this list is what clears the account icon's badge —
        // see lib/orderNotifications.js.
        markOrdersSeen(currentUser?.id);
      })
      .catch((err) => setError(err.message || "Could not load your orders."));
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [page, search]);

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

  const handleClearDelivered = async () => {
    setArchiving(true);
    try {
      await archiveDeliveredOrders();
      // Delivered orders may have made up the whole current page —
      // safest to land back on page 1 rather than end up on a page
      // that no longer exists.
      setPage(1);
      load();
    } catch (err) {
      setError(err?.response?.data?.message || "Could not clear delivered orders.");
    } finally {
      setArchiving(false);
      setConfirmingArchive(false);
    }
  };

  const pageCount = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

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

      <div className="storeSetupListToolbar">
        <input
          type="search"
          className="storeSetupSearch"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search by order id, name or email"
          aria-label="Search orders"
        />
        <button
          type="button"
          className="storeSetupClearBtn"
          onClick={() => setConfirmingArchive(true)}
          disabled={archiving}
        >
          {archiving ? "Clearing…" : "Clear delivered"}
        </button>
      </div>

      {orders === null ? (
        // Only still loading if nothing has failed — a failed load leaves
        // `orders` null forever, which otherwise spins under the error.
        !error && <CircularProgress size={28} />
      ) : orders.length === 0 ? (
        <p className="storeSetupEmpty">
          {search
            ? "No orders match that search."
            : "No orders yet. They'll show up here as soon as a buyer checks out."}
        </p>
      ) : (
        <>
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

          {pageCount > 1 && (
            <div className="storeSetupPagination">
              <Pagination
                count={pageCount}
                page={page}
                onChange={(_, value) => setPage(value)}
                size="small"
              />
            </div>
          )}
        </>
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

      <ConfirmDialog
        open={confirmingArchive}
        title="Clear delivered orders?"
        message="Hides every delivered order from this list. Nothing is deleted — the records are still kept, just out of the way."
        confirmLabel="Clear delivered"
        confirmColor="primary"
        busy={archiving}
        onConfirm={handleClearDelivered}
        onClose={() => setConfirmingArchive(false)}
      />
    </div>
  );
};

export default OrdersList;
