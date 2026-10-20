import { useEffect, useState, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import ProductLoadState from "./ProductLoadState";
import { useStoreSession } from "./StoreSessionContext";
import { queryClient } from "../../lib/queryClient";
import { screeningInput } from "../../lib/cinema";
import useProductCreationAttempt from "./useProductCreationAttempt";
import useProductDraft from "./useProductDraft";
import useProductSubmit from "./useProductSubmit";
import useProductFormListing from "./useProductFormListing";
import ProductFormEditor from "./ProductFormEditor";
import type { CinemaForm } from "../../lib/cinema";
import {
  findMissingProductFields,
  getProductListingFlags,
} from "./productFormViewModel";
import useProductDraftControls from "./useProductDraftControls";
import useProductFormStoreData from "./useProductFormStoreData";
import reportProductFormFailure from "./productFormFailure";
import "./ProductForm.scss";

// Event listings get a ticket-stage selector instead of the listing type,
// since "Featured" or "Trending" means nothing for a ticket.
// Create/edit form: form card on the left, image panel on the right.
// Images are validated separately because UploadWidget keeps its own state.
const createMissingFieldsFinder =
  (
    form: Parameters<typeof findMissingProductFields>[0]["form"],
    isEditMode: boolean,
    isCinemaListing: boolean,
    isSneakerListing: boolean,
    isEventListing: Parameters<
      typeof findMissingProductFields
    >[0]["isEventListing"],
    storeAreas: Parameters<typeof findMissingProductFields>[0]["storeAreas"],
  ) =>
  () =>
    findMissingProductFields({
      form,
      isEditMode,
      isCinemaListing,
      isSneakerListing,
      isEventListing,
      storeAreas,
    });

const ProductForm = () => {
  const { tenantSlug } = useStoreSession();
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditMode = Boolean(id);

  const [form, dispatchForm] = useProductDraft();
  const [images, setImages] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  // Set from UploadWidget's upload-added until success/close, so the form
  // can't be saved while a photo is still uploading.
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  const creationAttempt = useProductCreationAttempt();
  const [cinemaForm, setCinemaForm] = useState<CinemaForm>(() =>
    screeningInput(),
  );
  const {
    isEventsStore,
    isPublicStore,
    storeLookupFailed,
    storeAreas,
    categories,
    categoriesLoaded,
    subCategories,
  } = useProductFormStoreData({ tenantSlug, setError });
  const {
    wasEventListing,
    isLoadingProduct,
    loadedProductId,
    loadedQuantity,
    loadedAreaId,
    productLoadError,
    retryProductLoad,
  } = useProductFormListing({
    tenantSlug,
    isEditMode,
    dispatchForm,
    setCinemaForm,
    setImages,
    setError,
  });

  // Fallback in case Cloudinary's close event is missed, so the submit
  // button can't stay disabled.
  useEffect(() => {
    if (!isUploadingImage) return;
    const timeoutId = setTimeout(() => setIsUploadingImage(false), 90000);
    return () => clearTimeout(timeoutId);
  }, [isUploadingImage]);

  // Decides the ticket stage, and so whether a sale mints tickets.
  // - Events-only store: always an event listing.
  // - Multi-area store: only when a ticked category is under Events.
  // - No categories ticked: keeps whatever it was before.
  // null while the profile or categories are loading; submit waits.
  const {
    isEventListing,
    isCinemaListing,
    hasCinemaCategory,
    hasNonCinemaCategory,
    isFashionListing,
    isSneakerListing,
  } = getProductListingFlags({
    isEventsStore,
    storeLookupFailed,
    wasEventListing,
    storeAreas,
    categoriesLoaded,
    categories,
    form,
    cinemaForm,
  });
  const draftControls = useProductDraftControls(dispatchForm);

  const findMissingFields = createMissingFieldsFinder(
    form,
    isEditMode,
    isCinemaListing,
    isSneakerListing,
    isEventListing,
    storeAreas,
  );

  // Whether the form differs from what was loaded (or from the blank new
  // form), so leaving the page can warn before edits are lost.
  const formSnapshot = JSON.stringify({ form, images });
  const snapshotRef = useRef(formSnapshot);
  snapshotRef.current = formSnapshot;
  const [savedSnapshot, setSavedSnapshot] = useState<string | null>(null);
  const leavingRef = useRef(false);

  const handleSubmit = useProductSubmit({
    isSubmitting,
    isEditMode,
    loadedProductId,
    id,
    productLoadError,
    isEventListing,
    storeLookupFailed,
    isUploadingImage,
    hasCinemaCategory,
    hasNonCinemaCategory,
    findMissingFields,
    fail: (message, fieldId) =>
      reportProductFormFailure(message, fieldId, setError),
    isCinemaListing,
    isFashionListing,
    isSneakerListing,
    cinemaForm,
    form,
    loadedQuantity,
    loadedAreaId,
    storeAreas,
    images,
    isPublicStore,
    creationAttempt,
    setIsSubmitting,
    setError,
    queryCache: queryClient,
    leavingRef,
    navigate,
  });
  useEffect(() => {
    setSavedSnapshot(isLoadingProduct ? null : snapshotRef.current);
  }, [isLoadingProduct, loadedProductId, id]);

  if (isEditMode && (isLoadingProduct || loadedProductId !== String(id))) {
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
