import { EVENT_STAGE_LABELS } from "../../lib/eventStage";
import { screeningLabel } from "../../lib/cinema";
import { fetchTicketAdmitters, fetchTicketEvents } from "../../api/storeApi";

interface TicketFiltersProps {
  events: Awaited<ReturnType<typeof fetchTicketEvents>>;
  eventFilter: string;
  onEventFilterChange: (value: string) => void;
  admittedByFilter: string;
  setAdmittedByFilter: (value: string) => void;
  admitters: Awaited<ReturnType<typeof fetchTicketAdmitters>>;
  stageFilter: string;
  setStageFilter: (value: string) => void;
  applyFilters: () => void;
  isFiltering: boolean;
}

export default function TicketFilters({
  events,
  eventFilter,
  onEventFilterChange,
  admittedByFilter,
  setAdmittedByFilter,
  admitters,
  stageFilter,
  setStageFilter,
  applyFilters,
  isFiltering,
}: TicketFiltersProps) {
  return (
    <>
      <div className="ticketFilters">
        {events.length > 0 && (
          <>
            <label htmlFor="ticketEventFilter">Event / screening</label>
            <select
              id="ticketEventFilter"
              value={eventFilter}
              onChange={
                /** @param {React.ChangeEvent<HTMLSelectElement>} event */ (
                  event,
                ) => onEventFilterChange(event.target.value)
              }
            >
              <option value="ALL">All events and screenings</option>
              {events.map((event) => (
                <option key={event.productId} value={event.productId ?? ""}>
                  {event.productTitle}
                  {event.cinema
                    ? ` · ${screeningLabel(event.cinema)} · ${event.cinema.auditorium}`
                    : ""}
                </option>
              ))}
            </select>
          </>
        )}
        <label htmlFor="ticketAdmittedByFilter">Admitted by</label>
        <select
          id="ticketAdmittedByFilter"
          value={admittedByFilter}
          onChange={
            /** @param {React.ChangeEvent<HTMLSelectElement>} event */ (
              event,
            ) => setAdmittedByFilter(event.target.value)
          }
        >
          <option value="ALL">Anyone</option>
          {admitters.map((user) => (
            <option key={user.id} value={user.id}>
              {user.username}
            </option>
          ))}
        </select>
        <label htmlFor="ticketStageFilter">Ticket stage</label>
        <select
          id="ticketStageFilter"
          value={stageFilter}
          onChange={
            /** @param {React.ChangeEvent<HTMLSelectElement>} event */ (
              event,
            ) => setStageFilter(event.target.value)
          }
        >
          <option value="ALL">All stages</option>
          {Object.entries(EVENT_STAGE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="ticketFilterGo"
          onClick={applyFilters}
          disabled={isFiltering}
          aria-busy={isFiltering}
        >
          {isFiltering ? "Filtering…" : "Go"}
        </button>
      </div>
      {isFiltering && (
        <div className="ticketFilterProgress" role="status" aria-live="polite">
          <span>Updating tickets</span>
          <div className="ticketFilterProgressTrack" aria-hidden="true">
            <span />
          </div>
        </div>
      )}
    </>
  );
}
