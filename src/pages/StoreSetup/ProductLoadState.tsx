import Button from "@mui/material/Button";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";

export default function ProductLoadState({
  isLoadingProduct,
  productLoadError,
  onRetry,
}: {
  isLoadingProduct: boolean;
  productLoadError: string;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="productFormPage">
      <div className="formContainer">
        <h1>{t("merchant.productLoadState.editProduct")}</h1>
        {!isLoadingProduct && (
          <div role="alert" className="error">
            {productLoadError ||
              t("merchant.productLoadState.productDetailsWereNotLoaded")}
            <Button size="small" color="inherit" onClick={() => onRetry()}>
              {t("merchant.productLoadState.retry")}
            </Button>
          </div>
        )}
        <div className="wrapper productSkeleton">
          <div className="skeletonFields">
            {Array.from({ length: 8 }).map((_, i) => (
              <div className="skeletonItem" key={i}>
                <div className="skeletonLabel" />
                <div className="skeletonInput" />
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="sideContainer">
        <div className="skeletonImage" />
      </div>
    </div>
  );
}
