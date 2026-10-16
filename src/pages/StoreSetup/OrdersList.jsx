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
import { isScanSupported } from "../../components/TicketScanner/TicketScanner";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
import ListPager from "./ListPager";
import { useOrdersPageData } from "./hooks/useOrdersData";
import { useOptionalStoreSession } from "./StoreSessionContext";
import OrdersTable from "./OrdersTable";
import OrdersCollectionPanel from "./OrdersCollectionPanel";
import OrdersListControls from "./OrdersListControls";

// Ten, not 25: an order card is tall on a phone, and 25 of them was a long
// scroll before any page controls appeared at all.
const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 350;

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

      <OrdersCollectionPanel
        codeInput={codeInput}
        setCodeInput={setCodeInput}
        collecting={collecting}
        scanSupported={scanSupported}
        onCollect={handleCollect}
        scannerOpen={scannerOpen}
        setScannerOpen={setScannerOpen}
        onScanned={handleScanned}
        result={result}
      />

      <OrdersListControls
        searchInput={searchInput}
        setSearchInput={setSearchInput}
        teamAccess={teamAccess}
        setConfirmingArchive={setConfirmingArchive}
        archiving={archiving}
        archived={archived}
        setArchived={setArchived}
        setPage={setPage}
        filter={filter}
        onFilterChange={handleFilterChange}
        updating={updating}
      />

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
          <OrdersTable
            orders={orders}
            teamAccess={teamAccess}
            onResolve={openResolve}
          />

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
