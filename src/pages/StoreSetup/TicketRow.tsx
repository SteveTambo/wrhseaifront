import CinemaScreening from "../../components/CinemaScreening/CinemaScreening";
import { formatEventDate } from "../../lib/formatEventDate";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import React from "react";
import { CircularProgress } from "@mui/material";
import { ticketStageLabel } from "../../lib/eventStage";
export type Ticket = {
  id?: string | number;
  code?: string;
  ref?: string;
  productTitle?: string;
  status?: string;
  eventStage?: string | null;
  eventDate?: string | null;
  admissionKind?: string | null;
  cinema?: Record<string, unknown> | null;
  customerName?: string | null;
  customerEmail?: string | null;
  redeemedAt?: string | null;
};

export type HistoryState = {
  loading?: boolean;
  error?: string | null;
  events?:
    | {
        id: string;
        type: "REDEEMED" | "UNREDEEMED";
        createdAt: string;
        actorName?: string | null;
      }[]
    | null;
};

type TicketRowProps = {
  ticket: Ticket;
  toggleHistory: (id: string | number) => void;
  openHistoryCode?: string | number | null;
  historyState?: HistoryState | null;
};

export default function TicketRow({
  ticket: t,
  toggleHistory,
  openHistoryCode,
  historyState,
}: TicketRowProps) {
  const { t: translate } = useTranslation();
  return (
    <React.Fragment>
      <tr>
        <td className="storeSetupTitleCol" data-label="">
          <div className="ticketTitle">{t.productTitle}</div>
          <CinemaScreening cinema={t.cinema} compact />
          {!t.cinema && t.eventDate && (
            <div className="storeSetupOrderMeta">
              Event ends: {formatEventDate(t.eventDate)}
            </div>
          )}
          {!t.cinema && (
            <div className="storeSetupOrderMeta ticketStage">
              Ticket stage: {ticketStageLabel(t)}
            </div>
          )}
          {t.customerName && (
            <div className="storeSetupOrderMeta">{t.customerName}</div>
          )}
          {t.customerEmail && (
            <div className="storeSetupOrderMeta">{t.customerEmail}</div>
          )}
          {/* The ticket code is the buyer's secret, learned only by scanning
              it, so the list shows a short non-secret reference instead. */}
          {t.ref && <div className="ticketCode">Ref {t.ref}</div>}
        </td>
        <td className="storeSetupTypeCol" data-label="">
          <span
            className={`storeSetupTypeBadge storeSetupStatusBadge--${t.status?.toLowerCase() || "unknown"}`}
          >
            {t.status === "REDEEMED" ? "Used" : "Unused"}
          </span>
          {t.redeemedAt && (
            <div className="storeSetupOrderMeta">
              {new Date(t.redeemedAt).toLocaleString()}
            </div>
          )}
          <button
            type="button"
            className="ticketHistoryToggle"
            onClick={() => t.id != null && toggleHistory(t.id)}
          >
            {openHistoryCode === t.id
              ? translate("merchant.ticketRow.hideHistory")
              : "History"}
          </button>
        </td>
      </tr>
      {openHistoryCode === t.id && (
        <tr className="ticketHistoryRow">
          <td colSpan={2}>
            {historyState?.loading && <CircularProgress size={16} />}
            {historyState?.error && (
              <span className="ticketHistoryError">{historyState.error}</span>
            )}
            {historyState?.events && historyState.events.length === 0 && (
              <span className="ticketHistoryEmpty">
                {translate("merchant.ticketRow.neverScanned")}
              </span>
            )}
            {historyState?.events && historyState.events.length > 0 && (
              <ul className="ticketHistoryList">
                {historyState.events.map((ev) => (
                  <li key={ev.id}>
                    <strong>
                      {ev.type === "REDEEMED" ? "Admitted" : "Undone"}
                    </strong>
                    {" · "}
                    {new Date(ev.createdAt).toLocaleString()}
                    {ev.actorName ? ` by ${ev.actorName}` : ""}
                  </li>
                ))}
              </ul>
            )}
          </td>
        </tr>
      )}
    </React.Fragment>
  );
}
