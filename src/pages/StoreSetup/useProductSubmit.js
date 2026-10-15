import { createProduct, updateProduct } from "../../api/storeApi";
import { updateProductPriceAndQuantityCaches } from "../../lib/productCache";
import {
  buildProductFields,
  validateProductSubmission,
} from "./productSubmitHelpers";

/** @typedef {import("../../api/requestTypes").ProductCreateInput} ProductCreateInput */
/** @typedef {import("../../api/requestTypes").ProductUpdateInput} ProductUpdateInput */
/** @param {any} options */
export default function useProductSubmit(options) {
  /** @param {import("react").FormEvent} event */
  return async (event) => {
    event.preventDefault();
    const {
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
      fail,
      isCinemaListing,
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
      queryCache,
      leavingRef,
      navigate,
    } = options;

    if (isSubmitting) return;
    const validation = validateProductSubmission({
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
      fail,
      isCinemaListing,
      cinemaForm,
      form,
    });
    if (!validation.valid) return;

    setIsSubmitting(true);
    setError("");
    const fields = buildProductFields({
      isEditMode,
      isCinemaListing,
      form,
      loadedQuantity,
      loadedAreaId,
      storeAreas,
      images,
      isEventListing,
      isPublicStore,
      cinemaScreening: validation.cinemaScreening,
    });

    try {
      if (isEditMode) {
        const savedProduct =
          (await updateProduct(
            id,
            /** @type {ProductUpdateInput} */ (fields),
          )) || {};
        await updateProductPriceAndQuantityCaches(queryCache, id, {
          price: savedProduct.price ?? fields.price,
          quantity: savedProduct.quantity ?? fields.quantity,
        });
      } else {
        const fingerprint = JSON.stringify(fields);
        await createProduct(
          /** @type {ProductCreateInput} */ (fields),
          creationAttempt.keyFor(fingerprint),
        );
      }
      await queryCache.invalidateQueries({ queryKey: ["products"] });
      await queryCache.invalidateQueries({
        queryKey: ["merchant-products-overview"],
      });
      await queryCache.invalidateQueries({ queryKey: ["product", id] });
      leavingRef.current = true;
      navigate("/account/store/products");
    } catch (caught) {
      const error = /** @type {any} */ (caught);
      fail(
        error?.response?.data?.message ||
          `Could not ${isEditMode ? "update" : "create"} this product.`,
      );
      if (
        !isEditMode &&
        error?.response?.status >= 400 &&
        error.response.status < 500 &&
        error.response.status !== 408 &&
        error.response.status !== 429
      ) {
        creationAttempt.clear();
      }
    } finally {
      setIsSubmitting(false);
    }
  };
}
