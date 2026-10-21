import ReportModal from "../../components/ReportModal/ReportModal";
import "../../components/ReportModal/ReportModal.scss";
import NewCartDialog from "../../components/NewCartDialog/NewCartDialog";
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
        <NewCartDialog
          onClose={() => setPendingCartProduct(null)}
          onConfirm={handleStartNewCart}
        />
      )}
    </>
  );
}
