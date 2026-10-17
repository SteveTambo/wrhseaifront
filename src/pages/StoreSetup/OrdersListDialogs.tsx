import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
import type { ResolveRequest } from "./useOrdersListActions";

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
} as const;

interface Props {
  confirmingArchive: boolean;
  archived: boolean;
  archiving: boolean;
  onConfirmArchive: () => void;
  onCloseArchive: () => void;
  resolving: ResolveRequest | null;
  resolveNote: string;
  setResolveNote: (note: string) => void;
  resolveBusy: boolean;
  onResolve: () => void;
  onCloseResolve: () => void;
}

export default function OrdersListDialogs(props: Props) {
  const {
    confirmingArchive,
    archived,
    archiving,
    onConfirmArchive,
    onCloseArchive,
    resolving,
    resolveNote,
    setResolveNote,
    resolveBusy,
    onResolve,
    onCloseResolve,
  } = props;
  const archiveTitle = archived
    ? "Restore all archived orders?"
    : "Clear delivered orders?";
  const archiveMessage = archived
    ? "Returns all archived orders for your store to the active list, including orders outside the current filters. Delivery status stays the same."
    : "Moves delivered orders to Archived. Records and delivery status are kept, and you can restore them there.";
  const resolution = resolving?.resolution;

  return (
    <>
      <ConfirmDialog
        open={confirmingArchive}
        title={archiveTitle}
        message={archiveMessage}
        confirmLabel={archived ? "Restore all archived" : "Clear delivered"}
        confirmColor="primary"
        busy={archiving}
        onConfirm={onConfirmArchive}
        onClose={onCloseArchive}
      />
      <ConfirmDialog
        open={Boolean(resolving)}
        title={resolution ? resolutionCopy[resolution].title : ""}
        message={resolution ? resolutionCopy[resolution].message : ""}
        confirmLabel={resolution ? resolutionCopy[resolution].confirm : ""}
        confirmColor="primary"
        busy={resolveBusy}
        onConfirm={onResolve}
        onClose={onCloseResolve}
      >
        <label className="storeSetupOversoldNoteField">
          {resolution === "REFUNDED"
            ? "Refund transaction signature (optional)"
            : "Note (optional)"}
          <input
            value={resolveNote}
            onChange={(event) => setResolveNote(event.target.value)}
            maxLength={500}
            autoComplete="off"
            spellCheck="false"
          />
        </label>
      </ConfirmDialog>
    </>
  );
}
