import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { useQueryClient } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import { useSearchParams } from "react-router-dom";
import { Alert } from "@mui/material";
import PanelSkeleton from "../../components/PanelSkeleton/PanelSkeleton";
import { StoreSetupPanelFallback } from "./StoreSetupFallback";
import { selectCurrentUser } from "../../redux/authSlice";
import { markOrdersSeen } from "../../lib/orderNotifications";
import { isScanSupported } from "../../components/TicketScanner/TicketScanner";
import ListPager from "./ListPager";
import { useOrdersPageData } from "./hooks/useOrdersData";
import { useOptionalStoreSession } from "./StoreSessionContext";
import OrdersTable from "./OrdersTable";
import OrdersCollectionPanel from "./OrdersCollectionPanel";
import OrdersListControls from "./OrdersListControls";
import OrdersListDialogs from "./OrdersListDialogs";
import useOrdersListActions from "./useOrdersListActions";

const PAGE_SIZE = 10;
const SEARCH_DEBOUNCE_MS = 350;
const ORDER_FILTERS = ["ALL", "PLACED", "DELIVERED", "OVERSOLD"] as const;
type OrderFilter = (typeof ORDER_FILTERS)[number];

function isOrderFilter(value: string): value is OrderFilter {
  return ORDER_FILTERS.includes(value as OrderFilter);
}

const OrdersList = () => {
  const { t } = useTranslation();
  const session = useOptionalStoreSession();
  const teamAccess = session?.teamAccess === true;
  const showScannedBy = teamAccess || session?.assignedWork === true;
  const teamTenantSlug = teamAccess ? session.tenantSlug : undefined;
  const currentUser = useSelector(selectCurrentUser);
  const queryClient = useQueryClient();
  const [actionError, setActionError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<OrderFilter>("ALL");
  const [scanSupported] = useState(isScanSupported);
  const [searchParams, setSearchParams] = useSearchParams();
  const reloadOrders = () =>
    queryClient.invalidateQueries({ queryKey: ["merchant-orders"] });
  const actions = useOrdersListActions(reloadOrders, setPage, setActionError);
  const setCodeInput = actions.setCodeInput;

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
      archived: actions.archived,
    }),
    [filter, page, search, actions.archived, teamTenantSlug],
  );
  const ordersQuery = useOrdersPageData(orderParams);
  const orders = ordersQuery.data?.orders ?? null;
  const updating = ordersQuery.isPlaceholderData;
  const totalCount = ordersQuery.data?.totalCount ?? 0;
  const error =
    actionError ||
    (ordersQuery.error?.message ? ordersQuery.error.message : null);

  // Collecting the last order on the final page leaves that page empty, with
  // no pager to leave it: step back to the last page that still has orders.
  useEffect(() => {
    if (updating || !ordersQuery.data || page <= 1) return;
    if (ordersQuery.data.orders.length === 0 && totalCount > 0)
      setPage(Math.max(1, Math.ceil(totalCount / PAGE_SIZE)));
  }, [updating, ordersQuery.data, page, totalCount]);

  useEffect(() => {
    if (ordersQuery.data) markOrdersSeen(currentUser?.id);
  }, [ordersQuery.data, currentUser?.id]);

  useEffect(() => {
    const fromLink = searchParams.get("code");
    if (!fromLink) return;
    setCodeInput(fromLink);
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams, setCodeInput]);

  const handleFilterChange = (value: string) => {
    if (!isOrderFilter(value)) return;
    setActionError(null);
    setFilter(value);
    setPage(1);
  };

  if (ordersQuery.isPending && !ordersQuery.data && !error) {
    return <StoreSetupPanelFallback />;
  }

  return (
    <div className="storeSetupPanel">
      <div className="storeSetupPanelHeader">
        <h2>{t("merchant.ordersList.orders")}</h2>
      </div>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      <OrdersCollectionPanel
        codeInput={actions.codeInput}
        setCodeInput={actions.setCodeInput}
        collecting={actions.collecting}
        scanSupported={scanSupported}
        onCollect={actions.handleCollect}
        scannerOpen={actions.scannerOpen}
        setScannerOpen={actions.setScannerOpen}
        onScanned={actions.handleScanned}
        result={actions.result}
      />
      <OrdersListControls
        searchInput={searchInput}
        setSearchInput={setSearchInput}
        teamAccess={teamAccess}
        setConfirmingArchive={actions.setConfirmingArchive}
        archiving={actions.archiving}
        archived={actions.archived}
        setArchived={actions.setArchived}
        setPage={setPage}
        filter={filter}
        onFilterChange={handleFilterChange}
        updating={updating}
      />
      {orders === null ? (
        ordersQuery.isPending && !error && <PanelSkeleton />
      ) : orders.length === 0 ? (
        <p className="storeSetupEmpty storeSetupFilteredContent">
          {search || filter !== "ALL"
            ? t("merchant.ordersList.noOrdersMatchThisView")
            : t("merchant.ordersList.noOrdersYetTheyLl")}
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
            showScannedBy={showScannedBy}
            onResolve={actions.openResolve}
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
      <OrdersListDialogs
        confirmingArchive={actions.confirmingArchive}
        archived={actions.archived}
        archiving={actions.archiving}
        onConfirmArchive={actions.handleClearDelivered}
        onCloseArchive={() => actions.setConfirmingArchive(false)}
        resolving={actions.resolving}
        resolveNote={actions.resolveNote}
        setResolveNote={actions.setResolveNote}
        resolveBusy={actions.resolveBusy}
        onResolve={actions.handleResolve}
        onCloseResolve={() => actions.setResolving(null)}
      />
    </div>
  );
};

export default OrdersList;
