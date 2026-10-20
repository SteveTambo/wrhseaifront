import AddShoppingCartIcon from "@mui/icons-material/AddShoppingCart";
import ReportModal from "../../components/ReportModal/ReportModal";
import "../../components/ReportModal/ReportModal.scss";
import SharedDialog from "../../components/SharedDialog/SharedDialog";
import type { ProductViewData } from "./ProductPageSections";
import { useTranslation } from "../../i18n";

export function ProductOverlays({
  data,
  showReportModal,
  setShowReportModal,
  pendingCartProduct,
  setPendingCartProduct,
  handleStartNewCart,
}: {
  data?: ProductViewData;
  showReportModal: boolean;
  setShowReportModal: (open: boolean) => void;
  pendingCartProduct: unknown;
  setPendingCartProduct: (product: null) => void;
  handleStartNewCart: () => void;
}) {
  const { t } = useTranslation();
  const reportReasons = [
    t("product.reportReasons.misleading"),
    t("product.reportReasons.details"),
    t("product.reportReasons.prohibited"),
    t("product.reportReasons.inappropriate"),
  ];
  return (
    <>
      {data?.id && (
        <ReportModal
          open={showReportModal}
          onClose={() => setShowReportModal(false)}
          targetType="PRODUCT"
          targetId={data.id}
          title={t("product.reportListing")}
          reasons={reportReasons}
        />
      )}
      {pendingCartProduct && (
        <SharedDialog
          open
          onClose={() => setPendingCartProduct(null)}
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
              onClick={() => setPendingCartProduct(null)}
              aria-label={t("checkout.close")}
            >
              ×
            </button>
          </div>
          <p>{t("product.newCartDescription")}</p>
          <div className="reportModalButtons">
            <button
              type="button"
              className="reportCancelBtn"
              onClick={() => setPendingCartProduct(null)}
            >
              {t("product.keepCurrentCart")}
            </button>
            <button
              type="button"
              className="reportSubmitBtn"
              onClick={handleStartNewCart}
            >
              {t("product.startNewCart")}
            </button>
          </div>
        </SharedDialog>
      )}
    </>
  );
}
