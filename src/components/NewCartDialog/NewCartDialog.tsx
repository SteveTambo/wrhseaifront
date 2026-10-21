import AddShoppingCartIcon from "@mui/icons-material/AddShoppingCart";
import SharedDialog from "../SharedDialog/SharedDialog";
import { useTranslation } from "../../i18n";
import "../ReportModal/ReportModal.scss";

/**
 * Asks before dropping the cart's current items for a product from another
 * store or area. Shared by the product page and the product cards.
 */
export default function NewCartDialog({
  onClose,
  onConfirm,
}: {
  onClose: () => void;
  onConfirm: () => void;
}) {
  const { t } = useTranslation();
  return (
    <SharedDialog
      open
      onClose={onClose}
      // The dialog is portalled, but React still bubbles its clicks to a
      // product card's link when opened from one; stop them there.
      onClick={(event) => {
        event.preventDefault();
        event.stopPropagation();
      }}
      aria-labelledby="new-store-cart-title"
      slotProps={{ paper: { className: "reportModal" } }}
    >
      <div className="reportModalHeader">
        <div className="reportModalTitle">
          <span className="reportModalIcon">
            <AddShoppingCartIcon fontSize="small" />
          </span>
          <h3 id="new-store-cart-title">{t("product.newCartTitle")}</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("checkout.close")}
        >
          ×
        </button>
      </div>
      <p>{t("product.newCartDescription")}</p>
      <div className="reportModalButtons">
        <button type="button" className="reportCancelBtn" onClick={onClose}>
          {t("product.keepCurrentCart")}
        </button>
        <button type="button" className="reportSubmitBtn" onClick={onConfirm}>
          {t("product.startNewCart")}
        </button>
      </div>
    </SharedDialog>
  );
}
