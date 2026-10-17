import type { ComponentProps } from "react";
import { Alert, Button } from "@mui/material";
import TicketFilters from "./TicketFilters";

const STATUS_FILTERS = [
  { value: "ALL", label: "All" },
  { value: "VALID", label: "Unused" },
  { value: "REDEEMED", label: "Used" },
] as const;

interface TicketsListControlsProps {
  loadError: string | null;
  error: string | null;
  onRetry: () => void;
  filters: ComponentProps<typeof TicketFilters>;
  searchInput: string;
  onSearchChange: (value: string) => void;
  teamAccess: boolean;
  archiving: boolean;
  clearLabel: string;
  onOpenArchive: () => void;
  archived: boolean;
  onArchiveChange: (archived: boolean) => void;
  filter: string;
  onFilterChange: (filter: string) => void;
}

export default function TicketsListControls({
  loadError,
  error,
  onRetry,
  filters,
  searchInput,
  onSearchChange,
  teamAccess,
  archiving,
  clearLabel,
  onOpenArchive,
  archived,
  onArchiveChange,
  filter,
  onFilterChange,
}: TicketsListControlsProps) {
  return (
    <>
      {loadError && (
        <Alert
          severity="error"
          sx={{ mb: 2 }}
          action={
            <Button color="inherit" size="small" onClick={onRetry}>
              Retry
            </Button>
          }
        >
          {loadError}
        </Alert>
      )}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      <TicketFilters {...filters} />
      <div className="storeSetupListToolbar">
        <input
          type="search"
          className="storeSetupSearch"
          value={searchInput}
          onChange={(event) => onSearchChange(event.target.value)}
          placeholder="Search by name, email, event or ref"
          aria-label="Search tickets"
        />
        {!teamAccess && (
          <button
            type="button"
            className="storeSetupClearBtn"
            onClick={onOpenArchive}
            disabled={archiving}
          >
            {archiving ? "Updating…" : clearLabel}
          </button>
        )}
      </div>
      <div className="ticketFilters" aria-label="Ticket archive view">
        {[false, true].map((value) => (
          <button
            key={String(value)}
            type="button"
            className={archived === value ? "isActive" : ""}
            aria-pressed={archived === value}
            disabled={archiving}
            onClick={() => onArchiveChange(value)}
          >
            {value ? "Archived" : "Active"}
          </button>
        ))}
      </div>
      <div className="ticketFilters">
        {STATUS_FILTERS.map(({ value, label }) => (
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
    </>
  );
}
