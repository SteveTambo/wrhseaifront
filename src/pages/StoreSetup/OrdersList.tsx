import "../../i18n/lazy";
import { Alert } from "@mui/material";
import PanelSkeleton from "../../components/PanelSkeleton/PanelSkeleton";
import { StoreSetupPanelFallback } from "./StoreSetupFallback";
import ListPager from "./ListPager";
import OrdersTable from "./OrdersTable";
import OrdersCollectionPanel from "./OrdersCollectionPanel";
import OrdersListControls from "./OrdersListControls";
import OrdersListDialogs from "./OrdersListDialogs";
import {
  useOrdersListPage,
  isOrdersListOrderFilter,
} from "./hooks/useOrdersListPage";

export { isOrdersListOrderFilter };

const OrdersList = () => {
  const {
    PAGE_SIZE,
    actions,
    error,
    filter,
    handleFilterChange,
    orders,
    ordersQuery,
    page,
    scanSupported,
    search,
    searchInput,
    setPage,
    setSearchInput,
    showFallback,
    showScannedBy,
    t,
    teamAccess,
    totalCount,
    updating,
  } = useOrdersListPage();

  if (showFallback) {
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
