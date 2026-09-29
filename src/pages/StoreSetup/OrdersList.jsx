// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React, { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import { useSearchParams } from "react-router-dom";
import { Alert, CircularProgress } from "@mui/material";
import {
  archiveDeliveredOrders,
  collectOrder,
  markOrderDelivered,
} from "../../api/storeApi";
import { selectCurrentUser } from "../../redux/authSlice";
import { markOrdersSeen } from "../../lib/orderNotifications";
import TicketScanner, {
  isScanSupported,
} from "../../components/TicketScanner/TicketScanner";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
import ListPager from "./ListPager";
import { buildSolscanTxUrl } from "../../lib/solanaCluster";
import { formatUsdc } from "../../lib/money";
import { useOrdersPageData } from "./hooks/useOrdersData";

// Ten, not 25: an order card is tall on a phone, and 25 of them was a long
// scroll before any page controls appeared at all.
const PAGE_SIZE = 10;
// Waits for a pause in typing before actually querying — a fetch on
// every keystroke would fire a request per character for no benefit,
// since nobody reads the result of a search for "S", "Sa", "Sam" on the
// way to typing "Sam".
const SEARCH_DEBOUNCE_MS = 350;

// The scan banner's four outcomes reuse TicketsList's colours rather
// than growing a second palette that means the same four things — green
// for a clean collection, amber for "real order, already handed over"
// (which needs looking into, not turning away), red for a code that
// isn't ours. See .ticketResult in StoreSetup.scss.
const resultTone = {
  collected: "admitted",
  already: "used",
  unknown: "unknown",
  error: "error",
};

const deliveryAddressOf = (o) =>
  [o.deliveryAddress, o.deliveryCity, o.deliveryProvince, o.deliveryCountry]
    .filter(Boolean)
    .join(", ");

// The stall's counter, and the list behind it.
//
// Scanning the buyer's collection QR is the only way an order gets marked
// delivered. It's the one route that proves the buyer was actually there,
// which protects them as much as the merchant, so there is deliberately no
// button to mark an order delivered by hand.
const OrdersList = () => {
  const currentUser = useSelector(selectCurrentUser);
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState(null);

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState("ALL");

  const [codeInput, setCodeInput] = useState("");
  const [collecting, setCollecting] = useState(false);
  // { kind: "collected" | "already" | "unknown" | "error", message, order }
  const [result, setResult] = useState(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  // Resolved once, not per render: the answer can't change mid-session
  // and it gates whether the Scan button exists at all.
  const [scanSupported] = useState(isScanSupported);

  const [confirmingArchive, setConfirmingArchive] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [confirmingDelivery, setConfirmingDelivery] = useState(null);
  const [markingDelivered, setMarkingDelivered] = useState(false);

  const [searchParams, setSearchParams] = useSearchParams();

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

  const orderParams = useMemo(
    () => ({
      status: filter === "ALL" ? undefined : filter,
      page,
      pageSize: PAGE_SIZE,
      search,
    }),
    [filter, page, search],
  );
  const ordersQuery = useOrdersPageData(orderParams);
  const orders = ordersQuery.data?.orders ?? null;
  const totalCount = ordersQuery.data?.totalCount ?? 0;
  const error =
    actionError ||
    (ordersQuery.error?.message ? ordersQuery.error.message : null);

  useEffect(() => {
    if (ordersQuery.data) markOrdersSeen(currentUser?.id);
  }, [ordersQuery.data, currentUser?.id]);

  const reloadOrders = () =>
    queryClient.invalidateQueries({ queryKey: ["merchant-orders"] });

  const handleFilterChange = (value) => {
    setActionError(null);
    setFilter(value);
    setPage(1);
  };

  // Arriving from /collect/:code — the merchant scanned a receipt with
  // their phone's own camera app, landed on the public page and tapped
  // through. Prefill rather than auto-collect: it's one-way, and a link
  // can be opened by accident. Same reasoning, and same clearing of the
  // param, as TicketsList.
  useEffect(() => {
    const fromLink = searchParams.get("code");
    if (!fromLink) return;
    setCodeInput(fromLink);
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  // The in-app scanner hands back the whole /collect URL; someone reading
  // the printed code types just the code; a scanner gun pastes the link.
  // Accept all three rather than making the person at the stall work out
  // which is wanted.
  const normalise = (raw) => {
    const value = raw.trim();
    const match = value.match(/\/collect\/([^/?#\s]+)/);
    return match ? match[1] : value;
  };

  // Split out so the camera drives the exact same path as a typed code —
  // one place decides what collecting means, so the two entry points
  // can't drift.
  const collectCode = async (raw) => {
    if (collecting) return;

    const code = normalise(raw);
    if (!code) {
      setResult({
        kind: "unknown",
        message: "That didn't look like a valid collection code.",
      });
      return;
    }

    setCollecting(true);
    setResult(null);
    try {
      const res = await collectOrder(code);
      setResult({ kind: "collected", message: res.message, order: res.data });
      setCodeInput("");
      // Reloads rather than patching locally: the order may not be on
      // the current page at all (the stall usually scans without
      // searching first), so there may be nothing here to patch.
      reloadOrders();
    } catch (err) {
      const status = err?.response?.status;
      const data = err?.response?.data;
      if (status === 409) {
        setResult({
          kind: "already",
          message: data?.message,
          order: data?.data,
        });
        reloadOrders();
      } else if (status === 404) {
        setResult({
          kind: "unknown",
          message: data?.message || "Not a valid collection code.",
        });
      } else {
        setResult({
          kind: "error",
          message: data?.message || "Could not check that code.",
        });
      }
    } finally {
      setCollecting(false);
    }
  };

  const handleCollect = (e) => {
    e.preventDefault();
    collectCode(codeInput);
  };

  const handleScanned = (value) => {
    setScannerOpen(false);
    collectCode(value);
  };

  const handleClearDelivered = async () => {
    setArchiving(true);
    try {
      await archiveDeliveredOrders();
      // Delivered orders may have made up the whole current page —
      // safest to land back on page 1 rather than end up on a page
      // that no longer exists.
      setPage(1);
      reloadOrders();
    } catch (err) {
      setActionError(
        err?.response?.data?.message || "Could not clear delivered orders.",
      );
    } finally {
      setArchiving(false);
      setConfirmingArchive(false);
    }
  };

  const handleMarkDelivered = async () => {
    if (!confirmingDelivery) return;
    setMarkingDelivered(true);
    try {
      await markOrderDelivered(confirmingDelivery.id);
      reloadOrders();
    } catch (err) {
      setActionError(
        err?.response?.data?.message ||
          "Could not mark the order as delivered.",
      );
    } finally {
      setMarkingDelivered(false);
      setConfirmingDelivery(null);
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

      {/* First thing on the page, for the same reason the door's check box
          is first on TicketsList: a buyer is standing there, and the
          answer needs to arrive in under a second. */}
      <form className="ticketCheck" onSubmit={handleCollect}>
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
          {/* Only where the platform can actually decode a QR — offering a
              Scan button that opens a camera and then never reads anything
              is worse than not offering one. */}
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
        onDetected={handleScanned}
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
              {result.order.items
                .map(
                  (it) => `${it.quantity}× ${it.title || `#${it.productId}`}`,
                )
                .join(", ")}
            </span>
          )}
          {result.message && (
            <span className="ticketResultMeta">{result.message}</span>
          )}
        </div>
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

      <div className="ticketFilters" aria-label="Order status filter">
        {[
          ["ALL", "All"],
          ["PLACED", "Placed"],
          ["DELIVERED", "Delivered"],
        ].map(([value, label]) => (
          <button
            key={value}
            type="button"
            className={filter === value ? "isActive" : ""}
            onClick={() => handleFilterChange(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {orders === null ? (
        // Only still loading if nothing has failed — a failed load leaves
        // `orders` null forever, which otherwise spins under the error.
        ordersQuery.isPending && !error && <CircularProgress size={28} />
      ) : orders.length === 0 ? (
        <p className="storeSetupEmpty storeSetupFilteredContent">
          {search
            ? "No orders match that search."
            : "No orders yet. They'll show up here as soon as a buyer checks out."}
        </p>
      ) : (
        <div key={`${filter}-${search}`} className="storeSetupFilteredContent">
          <table className="storeSetupTable storeSetupOrdersTable">
            <thead>
              <tr>
                <th className="storeSetupOrderCol">Order</th>
                <th className="storeSetupTitleCol">Customer</th>
                <th className="storeSetupPriceCol">Total (USDC)</th>
                <th className="storeSetupTypeCol">Status</th>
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
                        .map(
                          (it) =>
                            `${it.quantity}× ${it.title || `#${it.productId}`}`,
                        )
                        .join(", ")}
                    </div>
                    {o.txSignature && (
                      <div className="storeSetupOrderTx" title={o.txSignature}>
                        Tx:{" "}
                        <a
                          href={buildSolscanTxUrl(o.txSignature)}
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
                    {o.customerEmail && (
                      <div className="storeSetupOrderMeta">
                        {o.customerEmail}
                      </div>
                    )}
                    {/* Orders placed before delivery details were collected have
                        no address at all — rendering the div regardless left an
                        empty line inside every such card. */}
                    {deliveryAddressOf(o) && (
                      <div className="storeSetupOrderMeta">
                        {deliveryAddressOf(o)}
                      </div>
                    )}
                  </td>
                  <td className="storeSetupPriceCol" data-label="Total">
                    {o.totalAmount != null
                      ? `$${formatUsdc(o.totalAmount)}`
                      : "—"}
                  </td>
                  <td className="storeSetupTypeCol" data-label="">
                    <span
                      className={`storeSetupTypeBadge storeSetupStatusBadge--${o.status.toLowerCase()}`}
                    >
                      {o.status === "DELIVERED" ? "Delivered" : "Placed"}
                    </span>
                    {o.status === "PLACED" && (
                      <button
                        type="button"
                        className="storeSetupMarkDeliveredBtn"
                        onClick={() => setConfirmingDelivery(o)}
                      >
                        Mark delivered
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <ListPager
            page={page}
            pageSize={PAGE_SIZE}
            totalCount={totalCount}
            noun="order"
            onChange={setPage}
          />
        </div>
      )}

      <ConfirmDialog
        open={confirmingArchive}
        title="Clear delivered orders?"
        message="Hides every delivered order from this list. Nothing is deleted. The records are still kept, just out of the way."
        confirmLabel="Clear delivered"
        confirmColor="primary"
        busy={archiving}
        onConfirm={handleClearDelivered}
        onClose={() => setConfirmingArchive(false)}
      />
      <ConfirmDialog
        open={Boolean(confirmingDelivery)}
        title="Mark order as delivered?"
        message={
          confirmingDelivery
            ? `Confirm that order ${confirmingDelivery.externalOrderId} has been handed to the customer. This action will be recorded in the merchant audit history.`
            : ""
        }
        confirmLabel="Yes, mark delivered"
        confirmColor="primary"
        busy={markingDelivered}
        onConfirm={handleMarkDelivered}
        onClose={() => setConfirmingDelivery(null)}
      />
    </div>
  );
};

export default OrdersList;
