import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
import type { TicketEventMismatch } from "./useTicketActions";

interface TicketsListDialogsProps {
  confirmingUndo: boolean;
  undoing: boolean;
  onUndo: () => void;
  onCloseUndo: () => void;
  eventMismatch: TicketEventMismatch | null;
  selectedEventTitle: string | undefined;
  admittingAnyway: boolean;
  onAdmitAnyway: () => void;
  onCloseEventMismatch: () => void;
  confirmingArchive: boolean;
  clearLabel: string;
  archived: boolean;
  clearUnused: boolean;
  archiving: boolean;
  onClear: () => void;
  onCloseArchive: () => void;
}

export default function TicketsListDialogs({
  confirmingUndo,
  undoing,
  onUndo,
  onCloseUndo,
  eventMismatch,
  selectedEventTitle,
  admittingAnyway,
  onAdmitAnyway,
  onCloseEventMismatch,
  confirmingArchive,
  clearLabel,
  archived,
  clearUnused,
  archiving,
  onClear,
  onCloseArchive,
}: TicketsListDialogsProps) {
  return (
    <>
      <ConfirmDialog
        open={confirmingUndo}
        title="Undo this admission?"
        message="This un-admits the guest. Only do this if the scan really was a mistake."
        confirmLabel="Undo"
        confirmColor="error"
        busy={undoing}
        onConfirm={onUndo}
        onClose={onCloseUndo}
      />
      <ConfirmDialog
        open={Boolean(eventMismatch)}
        title="Wrong event?"
        message={
          eventMismatch
            ? `This ticket is for "${eventMismatch.ticket?.productTitle}", not ` +
              `"${selectedEventTitle || "the selected event"}", the event this door is checking. ` +
              "Admit it anyway?"
            : ""
        }
        confirmLabel="Admit anyway"
        confirmColor="warning"
        busy={admittingAnyway}
        onConfirm={onAdmitAnyway}
        onClose={onCloseEventMismatch}
      />
      <ConfirmDialog
        open={confirmingArchive}
        title={`${clearLabel} tickets?`}
        message={
          archived
            ? "Returns all archived tickets for your store to the active list, including tickets outside the current filters. Admission status and history stay the same."
            : clearUnused
              ? "Moves unused tickets to Archived only after their event ended more than a day ago. Upcoming and undated tickets stay active. You can restore archived tickets later."
              : "Moves used tickets to Archived. Admission status and history are kept, and you can restore them there."
        }
        confirmLabel={clearLabel}
        confirmColor="primary"
        busy={archiving}
        onConfirm={onClear}
        onClose={onCloseArchive}
      />
    </>
  );
}
