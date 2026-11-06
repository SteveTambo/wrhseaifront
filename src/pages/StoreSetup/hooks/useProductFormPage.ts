import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { queryClient } from "../../../lib/queryClient";
import { screeningInput } from "../../../lib/cinema";
import type { CinemaForm } from "../../../lib/cinema";
import { selectCurrentUser } from "../../../redux/authSlice";
import { store } from "../../../redux/store";
import reportProductFormFailure from "../productFormFailure";
import {
  createProductFormMissingFieldsFinder,
  getProductListingFlags,
} from "../productFormViewModel";
import useProductCreationAttempt from "../useProductCreationAttempt";
import useProductDraft from "../useProductDraft";
import useProductDraftControls from "../useProductDraftControls";
import useProductFormListing from "../useProductFormListing";
import useProductFormStoreData from "../useProductFormStoreData";
import useProductSubmit from "../useProductSubmit";
import { useStoreSession } from "../StoreSessionContext";

export function useProductFormPage() {
  // Read from the module store so unit tests without a Redux <Provider> still work.
  const currentUser = selectCurrentUser(store.getState());
  const { tenantSlug } = useStoreSession();
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditMode = Boolean(id);

  const [form, dispatchForm] = useProductDraft();
  const [images, setImages] = useState<string[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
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

  useEffect(() => {
    if (!isUploadingImage) return;
    const timeoutId = setTimeout(() => setIsUploadingImage(false), 90000);
    return () => clearTimeout(timeoutId);
  }, [isUploadingImage]);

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

  const findMissingFields = createProductFormMissingFieldsFinder(
    form,
    isEditMode,
    isCinemaListing,
    isSneakerListing,
    isEventListing,
    storeAreas,
  );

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
    currentUser,
    leavingRef,
    navigate,
  });

  useEffect(() => {
    setSavedSnapshot(isLoadingProduct ? null : snapshotRef.current);
  }, [isLoadingProduct, loadedProductId, id]);

  const showProductLoadState =
    isEditMode && (isLoadingProduct || loadedProductId !== String(id));

  return {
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
    loadedProductId,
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
  };
}
