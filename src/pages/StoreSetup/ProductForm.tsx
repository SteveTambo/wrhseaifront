import ProductLoadState from "./ProductLoadState";
import ProductFormEditor from "./ProductFormEditor";
import { useProductFormPage } from "./hooks/useProductFormPage";
import "./ProductForm.scss";

// Event listings get a ticket-stage selector instead of the listing type,
// since "Featured" or "Trending" means nothing for a ticket.
// Create/edit form: form card on the left, image panel on the right.
// Images are validated separately because UploadWidget keeps its own state.
const ProductForm = () => {
  const {
    draftControls,
    error,
    form,
    formSnapshot,
    handleSubmit,
    id,
    images,
    isCinemaListing,
    isEditMode,
    isEventListing,
    isFashionListing,
    isLoadingProduct,
    isPublicStore,
    isSneakerListing,
    isSubmitting,
    isUploadingImage,
    leavingRef,
    productLoadError,
    retryProductLoad,
    savedSnapshot,
    setCinemaForm,
    setImages,
    setIsUploadingImage,
    showProductLoadState,
    storeAreas,
    storeLookupFailed,
    subCategories,
    cinemaForm,
    categories,
    wasEventListing,
  } = useProductFormPage();

  if (showProductLoadState) {
    return (
      <ProductLoadState
        isLoadingProduct={isLoadingProduct}
        productLoadError={productLoadError}
        onRetry={retryProductLoad}
      />
    );
  }

  return (
    <ProductFormEditor
      props={{
        isSubmitting,
        dirty: savedSnapshot !== null && formSnapshot !== savedSnapshot,
        leavingRef,
        isEditMode,
        id,
        isCinemaListing,
        isFashionListing,
        isSneakerListing,
        form,
        cinemaForm,
        setCinemaForm,
        handleSubmit,
        storeLookupFailed,
        isEventListing,
        wasEventListing,
        isPublicStore,
        categories,
        subCategories,
        storeAreas,
        ...draftControls,
        isUploadingImage,
        error,
        images,
        setImages,
        setIsUploadingImage,
      }}
    />
  );
};

export default ProductForm;
