import Button from "@mui/material/Button";

export default function ProductLoadState({
  isLoadingProduct,
  productLoadError,
  onRetry,
}: {
  isLoadingProduct: boolean;
  productLoadError: string;
  onRetry: () => void;
}) {
  return (
    <div className="productFormPage">
      <div className="formContainer">
        <h1>Edit Product</h1>
        {!isLoadingProduct && (
          <div role="alert" className="error">
            {productLoadError || "Product details were not loaded."}
            <Button size="small" color="inherit" onClick={() => onRetry()}>
              Retry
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
