import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
import i18n, { useTranslation } from "../../i18n";
import "../../i18n/lazy";

interface PendingDelete {
  kind: "category" | "sub-category";
  title?: string;
}

interface CategoryDeleteDialogProps {
  pendingDelete: PendingDelete | null;
  busy: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export default function CategoryDeleteDialog({
  pendingDelete,
  busy,
  onConfirm,
  onClose,
}: CategoryDeleteDialogProps) {
  const { t } = useTranslation();
  return (
    <ConfirmDialog
      open={Boolean(pendingDelete)}
      title={i18n.t("merchantMsg.deleteTitle", {
        kind: pendingDelete?.kind || i18n.t("merchantMsg.item"),
      })}
      message={
        pendingDelete?.title && pendingDelete.kind === "category"
          ? i18n.t("merchantMsg.deleteCategory", { title: pendingDelete.title })
          : pendingDelete?.title
            ? i18n.t("merchantMsg.deleteSub", {
                title: pendingDelete.title,
                kind: pendingDelete.kind,
              })
            : i18n.t("merchantMsg.deleteGeneric")
      }
      confirmLabel={t("merchant.categoryDeleteDialog.delete")}
      busy={busy}
      onConfirm={onConfirm}
      onClose={onClose}
    />
  );
}
