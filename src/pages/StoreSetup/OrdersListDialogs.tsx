import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
import i18n, { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import type { ResolveRequest } from "./useOrdersListActions";

const resolutionCopy = {
  FULFILLED: {
    title: "Mark as fulfilled?",
    message: i18n.t("merchant.ordersListDialogs.youFoundTheStockAnd"),
    confirm: "Mark fulfilled",
  },
  REFUNDED: {
    title: "Mark as refunded?",
    message: i18n.t("merchant.ordersListDialogs.wrhseNeverHoldsPaymentsSo"),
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
  const { t } = useTranslation();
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
        confirmLabel={
          archived
            ? t("merchant.ordersListDialogs.restoreAllArchived")
            : t("merchant.ordersListDialogs.clearDelivered")
        }
        confirmColor="primary"
        busy={archiving}
        onConfirm={onConfirmArchive}
        onClose={onCloseArchive}
      />
      <ConfirmDialog
        open={Boolean(resolving)}
        title={resolution ? resolutionCopy[resolution].title : ""}
        message={
          resolution === "REFUNDED" &&
          resolving?.order.settlementMode === "escrow"
            ? t("merchant.cinemaCancellationPanel.requestEscrowRefund")
            : resolution
              ? resolutionCopy[resolution].message
              : ""
        }
        confirmLabel={
          resolution === "REFUNDED" &&
          resolving?.order.settlementMode === "escrow"
            ? t("merchant.cinemaCancellationPanel.requestEscrowRefund")
            : resolution
              ? resolutionCopy[resolution].confirm
              : ""
        }
        confirmColor="primary"
        busy={resolveBusy}
        onConfirm={onResolve}
        onClose={onCloseResolve}
      >
        {!(
          resolution === "REFUNDED" &&
          resolving?.order.settlementMode === "escrow"
        ) && (
          <label className="storeSetupOversoldNoteField">
            {resolution === "REFUNDED"
              ? t(
                  "merchant.ordersListDialogs.refundTransactionSignatureOptional",
                )
              : t("merchant.ordersListDialogs.noteOptional")}
            <input
              value={resolveNote}
              onChange={(event) => setResolveNote(event.target.value)}
              maxLength={500}
              autoComplete="off"
              spellCheck="false"
            />
          </label>
        )}
      </ConfirmDialog>
    </>
  );
}
