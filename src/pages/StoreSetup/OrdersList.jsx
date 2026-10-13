// @ts-nocheck
import React, { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import { useSearchParams } from "react-router-dom";
import { Alert } from "@mui/material";
import PanelSkeleton from "../../components/PanelSkeleton/PanelSkeleton";
import {
  archiveDeliveredOrders,
  restoreArchivedOrders,
  collectOrder,
  resolveOversoldOrder,
} from "../../api/storeApi";
import { selectCurrentUser } from "../../redux/authSlice";
import { markOrdersSeen } from "../../lib/orderNotifications";
import TicketScanner, {
  isScanSupported,
} from "../../components/TicketScanner/TicketScanner";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
import ListPager from "./ListPager";
import { buildPaymentExplorerUrl } from "../../lib/paymentExplorer";
import { formatUsdc } from "../../lib/money";
import { useOrdersPageData } from "./hooks/useOrdersData";
import { useOptionalStoreSession } from "./StoreSessionContext";

// Ten, not 25: an order card is tall on a phone, and 25 of them was a long
// scroll before any page controls appeared at all.
const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 350;

// Scan result colours, shared with TicketsList: green collected, amber
// already handed over (check it), red not our order.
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

// "2× Tote, 1× Cap". Donation orders carry one { type: "donation",
// amountUsdc } line with no product, title or quantity.
const itemsSummaryOf = (items) =>
  (Array.isArray(items) ? items : [])
    .map((it) =>
      it?.type === "donation"
        ? `Donation of $${formatUsdc(it.amountUsdc)}`
        : `${it.quantity}× ${it.title || `#${it.productId}`}`,
    )
    .join(", ");

// "Paid for 2× Tote, 1 left": what an oversold order took that the store
// didn't have (wrhseapi lib/stock.ts).
const oversoldSummaryOf = (o) =>
  (Array.isArray(o.oversoldItems) ? o.oversoldItems : [])
    .map(
      (line) =>
        `Paid for ${line.ordered}× ${line.title || `#${line.productId}`}, ${line.available} left`,
    )
    .join("; ");

const resolutionCopy = {
  FULFILLED: {
    title: "Mark as fulfilled?",
    message:
      "You found the stock and will hand this order over as normal. The buyer's collection code still works.",
    confirm: "Mark fulfilled",
  },
  REFUNDED: {
    title: "Mark as refunded?",
    message:
      "WRHSE never holds payments, so send the refund from your own wallet first, then record it here.",
    confirm: "Mark refunded",
  },
};

// Order list and collection counter. Delivery requires the buyer's
// collection QR or receipt code.
const OrdersList = () => {
  const session = useOptionalStoreSession();
  const teamAccess = session?.teamAccess === true;
  const teamTenantSlug = teamAccess ? session.tenantSlug : undefined;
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
  const [archived, setArchived] = useState(false);

  // { order, resolution: "FULFILLED" | "REFUNDED" } while the dialog is open.
  const [resolving, setResolving] = useState(null);
  const [resolveNote, setResolveNote] = useState("");
  const [resolveBusy, setResolveBusy] = useState(false);

  const [searchParams, setSearchParams] = useSearchParams();

  // Debounce the search and go back to page 1. Only a changed search resets
  // the page: this also ran once on load, and undid a page change made in
  // the first moment.
  useEffect(() => {
    const next = searchInput.trim();
    if (next === search) return undefined;
    const timer = setTimeout(() => {
      setSearch(next);
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput, search]);

  const orderParams = useMemo(
    () => ({
      teamTenantSlug,
      status: filter === "ALL" ? undefined : filter,
      page,
      pageSize: PAGE_SIZE,
      search,
      archived,
    }),
    [filter, page, search, archived, teamTenantSlug],
  );
  const ordersQuery = useOrdersPageData(orderParams);
  const orders = ordersQuery.data?.orders ?? null;
  // The previous page or filter's rows, shown while the new ones load.
  const updating = ordersQuery.isPlaceholderData;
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

  // Arrived from /collect/:code via the phone's camera app. Prefill rather
  // than collect, and clear the param, as in TicketsList.
  useEffect(() => {
    const fromLink = searchParams.get("code");
    if (!fromLink) return;
    setCodeInput(fromLink);
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  // Accept the scanned /collect URL, a pasted link or a typed code.
  const normalise = (raw) => {
    const value = raw.trim();
    const match = value.match(/\/collect\/([^/?#\s]+)/);
    return match ? match[1] : value;
  };

  // Used by both the typed code and the camera.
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
      if (archived) await restoreArchivedOrders();
      else await archiveDeliveredOrders();
      // The current page may now be empty, so go back to page 1.
      setPage(1);
      reloadOrders();
    } catch (err) {
      setActionError(
        err?.response?.data?.message || "Could not update order archives.",
      );
    } finally {
      setArchiving(false);
      setConfirmingArchive(false);
    }
  };

  const openResolve = (order, resolution) => {
    setActionError(null);
    setResolveNote("");
    setResolving({ order, resolution });
  };

  const handleResolve = async () => {
    if (!resolving) return;
    setResolveBusy(true);
    try {
      await resolveOversoldOrder(
        resolving.order.id,
        resolving.resolution,
        resolveNote.trim() || undefined,
      );
      reloadOrders();
    } catch (err) {
      // 409: already resolved, e.g. from another device. Show that state.
      if (err?.response?.status === 409) reloadOrders();
      else
        setActionError(
          err?.response?.data?.message || "Could not update that order.",
        );
    } finally {
      setResolveBusy(false);
      setResolving(null);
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
              {itemsSummaryOf(result.order.items)}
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
        {!teamAccess && (
          <button
            type="button"
            className="storeSetupClearBtn"
            onClick={() => setConfirmingArchive(true)}
            disabled={archiving}
          >
            {archiving
              ? "Updating…"
              : archived
                ? "Restore all archived"
                : "Clear delivered"}
          </button>
        )}
      </div>

      <div className="ticketFilters" aria-label="Order archive view">
        {[false, true].map((value) => (
          <button
            key={String(value)}
            type="button"
            className={archived === value ? "isActive" : ""}
            aria-pressed={archived === value}
            disabled={archiving}
            onClick={() => {
              setArchived(value);
              setPage(1);
              setConfirmingArchive(false);
            }}
          >
            {value ? "Archived" : "Active"}
          </button>
        ))}
      </div>

      <div className="ticketFilters" aria-label="Order status filter">
        {[
          ["ALL", "All"],
          ["PLACED", "Placed"],
          ["DELIVERED", "Delivered"],
          ["OVERSOLD", "Oversold"],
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

      {updating && (
        <div className="ticketFilterProgress" role="status" aria-live="polite">
          <span>Updating orders</span>
          <div className="ticketFilterProgressTrack" aria-hidden="true">
            <span />
          </div>
        </div>
      )}

      {orders === null ? (
        // Don't spin under an error; a failed load leaves orders null.
        ordersQuery.isPending && !error && <PanelSkeleton />
      ) : orders.length === 0 ? (
        <p className="storeSetupEmpty storeSetupFilteredContent">
          {search || filter !== "ALL"
            ? "No orders match this view."
            : "No orders yet. They'll show up here as soon as a buyer checks out."}
        </p>
      ) : (
        <div
          key={`${filter}-${search}`}
          className={`storeSetupFilteredContent${updating ? " isUpdating" : ""}`}
          aria-busy={updating}
        >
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
                      {itemsSummaryOf(o.items)}
                    </div>
                    {o.oversoldAt && (
                      <div
                        className={`storeSetupOrderOversold${o.oversoldResolvedAt ? " isResolved" : ""}`}
                      >
                        <strong>
                          {!o.oversoldResolvedAt
                            ? "Oversold"
                            : o.oversoldResolution === "REFUNDED"
                              ? "Oversold · refunded"
                              : "Oversold · fulfilled"}
                        </strong>
                        <span>{oversoldSummaryOf(o)}</span>
                        {o.oversoldNote && (
                          <span className="storeSetupOrderOversoldNote">
                            {o.oversoldNote}
                          </span>
                        )}
                        {!teamAccess && !o.oversoldResolvedAt && (
                          <div className="storeSetupOrderOversoldActions">
                            <button
                              type="button"
                              onClick={() => openResolve(o, "FULFILLED")}
                            >
                              Fulfilled
                            </button>
                            <button
                              type="button"
                              onClick={() => openResolve(o, "REFUNDED")}
                            >
                              Refunded
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                    {o.txSignature && (
                      <div className="storeSetupOrderTx" title={o.txSignature}>
                        Tx:{" "}
                        <a
                          href={
                            buildPaymentExplorerUrl(
                              o.txSignature,
                              o.paymentChain,
                            ) || undefined
                          }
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
                    {/* Older orders may have no address. */}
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
                      {o.type === "DONATION"
                        ? "Donation"
                        : o.status === "DELIVERED"
                          ? "Delivered"
                          : "Placed"}
                    </span>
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
            disabled={updating}
          />
        </div>
      )}

      <ConfirmDialog
        open={confirmingArchive}
        title={
          archived ? "Restore all archived orders?" : "Clear delivered orders?"
        }
        message={
          archived
            ? "Returns all archived orders for your store to the active list, including orders outside the current filters. Delivery status stays the same."
            : "Moves delivered orders to Archived. Records and delivery status are kept, and you can restore them there."
        }
        confirmLabel={archived ? "Restore all archived" : "Clear delivered"}
        confirmColor="primary"
        busy={archiving}
        onConfirm={handleClearDelivered}
        onClose={() => setConfirmingArchive(false)}
      />

      <ConfirmDialog
        open={Boolean(resolving)}
        title={resolving ? resolutionCopy[resolving.resolution].title : ""}
        message={resolving ? resolutionCopy[resolving.resolution].message : ""}
        confirmLabel={
          resolving ? resolutionCopy[resolving.resolution].confirm : ""
        }
        confirmColor="primary"
        busy={resolveBusy}
        onConfirm={handleResolve}
        onClose={() => setResolving(null)}
      >
        <label className="storeSetupOversoldNoteField">
          {resolving?.resolution === "REFUNDED"
            ? "Refund transaction signature (optional)"
            : "Note (optional)"}
          <input
            value={resolveNote}
            onChange={(e) => setResolveNote(e.target.value)}
            maxLength={500}
            autoComplete="off"
            spellCheck="false"
          />
        </label>
      </ConfirmDialog>
    </div>
  );
};

export default OrdersList;
