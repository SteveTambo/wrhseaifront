import React from "react";

/** @param {{searchInput: string, setSearchInput: (value: string) => void, teamAccess: boolean, setConfirmingArchive: (value: boolean) => void, archiving: boolean, archived: boolean, setArchived: (value: boolean) => void, setPage: (value: number) => void, filter: string, onFilterChange: (value: string) => void, updating: boolean}} props */
function OrdersListControls(props) {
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
            onClick={() => onFilterChange(value)}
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
    </>
  );
}

export default OrdersListControls;
