import type { FormEvent } from "react";
import i18n from "../../i18n";
import "../../i18n/lazy";
import { createProduct, updateProduct } from "../../api/storeApi";
import { updateProductPriceAndQuantityCaches } from "../../lib/productCache";
import {
  buildProductFields,
  validateProductSubmission,
} from "./productSubmitHelpers";
import type { QueryClient } from "@tanstack/react-query";
import { accountScopedPrefixPredicate } from "../../lib/accountQueryScope";
import { asApiError } from "../../lib/apiErrorMessage";
import type { AuthUser } from "../../redux/authSlice";
import type {
  ProductFieldsContext,
  ProductValidationContext,
} from "./productSubmitHelpers";

type ProductCreateInput = import("../../api/requestTypes").ProductCreateInput;
type ProductUpdateInput = import("../../api/requestTypes").ProductUpdateInput;
export interface ProductSubmitOptions
  extends
    ProductValidationContext,
    Omit<ProductFieldsContext, "cinemaScreening"> {
  isSubmitting: boolean;
  creationAttempt: {
    keyFor: (fingerprint: string) => string;
    clear: () => void;
  };
  setIsSubmitting: (value: boolean) => void;
  setError: (value: string) => void;
  queryCache: QueryClient;
  /** When set, merchant overview cache reads/writes stay account-scoped. */
  currentUser?: AuthUser | null;
  leavingRef: { current: boolean };
  navigate: (to: string) => void;
}

export default function useProductSubmit(options: ProductSubmitOptions) {
  return async (event: FormEvent) => {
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
      queryCache,
      currentUser,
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
      isFashionListing,
      isSneakerListing,
      cinemaForm,
      form,
    });
    if (!validation.valid) return;

    setIsSubmitting(true);
    setError("");
    const fields = buildProductFields({
      isEditMode,
      isCinemaListing,
      isFashionListing,
      isSneakerListing,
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
        // Edit mode is only reachable from a /:id route, and validation has
        // already matched the loaded product to it.
        const productId = id as string;
        const savedProduct =
          (await updateProduct(productId, fields as ProductUpdateInput)) || {};
        await updateProductPriceAndQuantityCaches(
          queryCache,
          productId,
          {
            price: savedProduct.price ?? fields.price,
            discountPercent:
              savedProduct.discountPercent ?? fields.discountPercent,
            quantity: savedProduct.quantity ?? fields.quantity,
          },
          currentUser ?? null,
        );
      } else {
        const fingerprint = JSON.stringify(fields);
        await createProduct(
          fields as ProductCreateInput,
          creationAttempt.keyFor(fingerprint),
        );
      }
      await queryCache.invalidateQueries({ queryKey: ["products"] });
      await queryCache.invalidateQueries({
        predicate: accountScopedPrefixPredicate(
          "merchant-products-overview",
          currentUser ?? null,
        ),
      });
      await queryCache.invalidateQueries({ queryKey: ["product", id] });
      leavingRef.current = true;
      navigate("/account/store/products");
    } catch (caught) {
      const error = asApiError(caught);
      fail(
        error?.response?.data?.message ||
          (isEditMode
            ? i18n.t("merchantMsg.couldNotUpdate")
            : i18n.t("merchantMsg.couldNotCreate")),
      );
      const status = error.response?.status;
      if (
        !isEditMode &&
        status !== undefined &&
        status >= 400 &&
        status < 500 &&
        status !== 408 &&
        status !== 429
      ) {
        creationAttempt.clear();
      }
    } finally {
      setIsSubmitting(false);
    }
  };
}
