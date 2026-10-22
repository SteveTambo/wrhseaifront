import React from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";

interface OrdersListControlsProps {
  searchInput: string;
  setSearchInput: (value: string) => void;
  teamAccess: boolean;
  setConfirmingArchive: (value: boolean) => void;
  archiving: boolean;
  archived: boolean;
  setArchived: (value: boolean) => void;
  setPage: (value: number) => void;
  filter: string;
  onFilterChange: (value: string) => void;
  updating: boolean;
}

function OrdersListControls(props: OrdersListControlsProps) {
  const { t } = useTranslation();
  const {
    searchInput,
    setSearchInput,
    teamAccess,
    setConfirmingArchive,
    archiving,
    archived,
    setArchived,
    setPage,
    filter,
    onFilterChange,
    updating,
  } = props;
  return (
    <>
      <div className="storeSetupListToolbar">
        <input
          type="search"
          className="storeSetupSearch"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder={t("merchant.ordersListControls.searchByOrderIdName")}
          aria-label={t("merchant.ordersListControls.searchOrders")}
        />
        {!teamAccess && (
          <button
            type="button"
            className="storeSetupClearBtn"
            onClick={() => setConfirmingArchive(true)}
            disabled={archiving}
          >
            {archiving
              ? t("merchant.ordersListControls.updating")
              : archived
                ? t("merchant.ordersListControls.restoreAllArchived")
                : t("merchant.ordersListControls.clearDelivered")}
          </button>
        )}
      </div>

      <div
        className="ticketFilters"
        aria-label={t("merchant.ordersListControls.orderArchiveView")}
      >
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
            {value
              ? t("merchant.ordersListControls.archived")
              : t("merchant.ordersListControls.active")}
          </button>
        ))}
      </div>

      <div
        className="ticketFilters"
        aria-label={t("merchant.ordersListControls.orderStatusFilter")}
      >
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
            onClick={() => onFilterChange(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {updating && (
        <div className="ticketFilterProgress" role="status" aria-live="polite">
          <span>{t("merchant.ordersListControls.updatingOrders")}</span>
          <div className="ticketFilterProgressTrack" aria-hidden="true">
            <span />
          </div>
        </div>
      )}
    </>
  );
}

export default OrdersListControls;
