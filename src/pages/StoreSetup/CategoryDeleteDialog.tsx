import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";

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
  return (
    <ConfirmDialog
      open={Boolean(pendingDelete)}
      title={`Delete this ${pendingDelete?.kind || "item"}?`}
      message={
        pendingDelete?.title && pendingDelete.kind === "category"
          ? `"${pendingDelete.title}" will be removed. Products assigned only to it will remain visible in the same marketplace area(s), without a category. Products with other categories keep those assignments.`
          : pendingDelete?.title
            ? `"${pendingDelete.title}" will be removed. Products already filed under it stay in your store, but lose this ${pendingDelete.kind}.`
            : "This will be removed from your store."
      }
      confirmLabel="Delete"
      busy={busy}
      onConfirm={onConfirm}
      onClose={onClose}
    />
  );
}
