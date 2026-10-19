import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import SharedDialog from "../../components/SharedDialog/SharedDialog";
import type { StoreLocationAreasSectionProps } from "./StoreLocationAreasSection";

export default function AreaRemovalDialog({
  warning,
  onClose,
}: {
  warning: StoreLocationAreasSectionProps["areaRemovalWarning"];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  if (!warning) return null;
  return (
    <SharedDialog
      open
      onClose={onClose}
      aria-labelledby="area-removal-warning-title"
      slotProps={{ paper: { className: "reportModal" } }}
    >
      <div className="reportModalHeader">
        <div className="reportModalTitle">
          <span className="reportModalIcon">!</span>
          <h3 id="area-removal-warning-title">
            {t(
              "merchant.storeLocationAreasSection.archiveProductsBeforeRemovingThis",
            )}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("merchant.storeLocationAreasSection.close")}
        >
          ×
        </button>
      </div>
      <p>
        {warning.productCount} product
        {warning.productCount === 1
          ? t("merchant.storeLocationAreasSection.is")
          : t("merchant.storeLocationAreasSection.sAre")}{" "}
        {t("merchant.storeLocationAreasSection.filedUnder")}{" "}
        {warning.areas.map((area) => area.name).join(", ")}
        {t("merchant.storeLocationAreasSection.youMustDeleteThoseProducts")}
      </p>
      <div className="reportModalButtons">
        <button type="button" className="reportCancelBtn" onClick={onClose}>
          {t("merchant.storeLocationAreasSection.close")}
        </button>
      </div>
    </SharedDialog>
  );
}
