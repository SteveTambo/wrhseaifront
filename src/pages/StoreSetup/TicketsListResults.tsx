import PanelSkeleton from "../../components/PanelSkeleton/PanelSkeleton";
import ListPager from "./ListPager";
import TicketRow from "./TicketRow";
import type { HistoryState, Ticket } from "./TicketRow";

interface TicketsListResultsProps {
  tickets: Ticket[] | null;
  error: string | null;
  loadError: string | null;
  search: string;
  filter: string;
  eventFilter: string;
  toggleHistory: (id: string | number) => void;
  openHistoryCode: string | number | null;
  historyState: HistoryState | null;
  page: number;
  pageSize: number;
  totalCount: number;
  resultsKey: string;
  setPage: (page: number) => void;
}

export default function TicketsListResults({
  tickets,
  error,
  loadError,
  search,
  filter,
  eventFilter,
  toggleHistory,
  openHistoryCode,
  historyState,
  page,
  pageSize,
  totalCount,
  resultsKey,
  setPage,
}: TicketsListResultsProps) {
  if (tickets === null) return !error && !loadError ? <PanelSkeleton /> : null;
  if (tickets.length === 0) {
    return (
      <p className="storeSetupEmpty storeSetupFilteredContent">
        {search || filter !== "ALL" || eventFilter !== "ALL"
          ? "No tickets match this view."
          : "No tickets yet. They're created automatically when someone buys an event ticket or screening."}
      </p>
    );
  }

  return (
    <div key={resultsKey} className="storeSetupFilteredContent">
      <table className="storeSetupTable storeSetupTicketsTable">
        <thead>
          <tr>
            <th className="storeSetupTitleCol">Ticket</th>
            <th className="storeSetupTypeCol">Status</th>
          </tr>
        </thead>
        <tbody>
          {tickets.map((ticket) => (
            <TicketRow
              key={ticket.id ?? ticket.code}
              ticket={ticket}
              toggleHistory={toggleHistory}
              openHistoryCode={openHistoryCode}
              historyState={historyState}
            />
          ))}
        </tbody>
      </table>
      <ListPager
        page={page}
        pageSize={pageSize}
        totalCount={totalCount}
        noun="ticket"
        onChange={setPage}
      />
    </div>
  );
}
