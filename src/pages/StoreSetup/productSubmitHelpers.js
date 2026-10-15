import { PublicKey } from "@solana/web3.js";
import { screeningPayload } from "../../lib/cinema";

/** @param {any} options */
export function validateProductSubmission(options) {
  const {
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
  } = options;

  if (isEditMode && loadedProductId !== String(id)) {
    fail(productLoadError || "Load this product before saving changes.");
    return { valid: false };
  }
  if (isEventListing === null) {
    fail("Still loading your store details. Try again in a moment.");
    return { valid: false };
  }
  if (!isEditMode && storeLookupFailed) {
    fail("Couldn’t load your store profile. Reload before saving.");
    return { valid: false };
  }
  if (isUploadingImage) {
    fail("Still uploading your photo. Try again in a moment.");
    return { valid: false };
  }
  if (hasCinemaCategory && hasNonCinemaCategory) {
    fail(
      "Cinema screenings can only use Cinema categories. Remove the selection from the other area before continuing.",
    );
    return { valid: false };
  }

  const missing = /** @type {Array<[string,string]>} */ (findMissingFields());
  if (missing.length) {
    fail(
      `Please fill in: ${missing.map(([label]) => label).join(", ")}.`,
      missing[0][1],
    );
    return { valid: false };
  }
  if (!(Number(form.price) >= 1)) {
    fail("Price must be at least 1 USDC.", "price");
    return { valid: false };
  }

  let cinemaScreening;
  if (isCinemaListing && !isEditMode) {
    try {
      cinemaScreening = screeningPayload(cinemaForm);
    } catch (caught) {
      const error = /** @type {any} */ (caught);
      fail(error.message, "cinema-movieTitle");
      return { valid: false };
    }
  }
  const quantity = isCinemaListing ? 0 : Number(form.quantity);
  if (!Number.isInteger(quantity) || quantity < 0) {
    fail("Quantity must be a whole number, 0 or more.", "quantity");
    return { valid: false };
  }
  if (form.isConsignment) {
    try {
      new PublicKey(form.supplierWallet.trim());
    } catch {
      fail("Enter a valid Solana supplier wallet address.", "supplierWallet");
      return { valid: false };
    }
  }
  if (!form.acceptedPaymentMethods.length) {
    fail("Choose at least one accepted payment method.");
    return { valid: false };
  }
  return { valid: true, cinemaScreening };
}

/** @param {any} options */
export function buildProductFields(options) {
  const {
    isEditMode,
    isCinemaListing,
    form,
    loadedQuantity,
    loadedAreaId,
    storeAreas,
    images,
    isEventListing,
    isPublicStore,
    cinemaScreening,
  } = options;
  const editedQuantity = form.quantity === "" ? null : Number(form.quantity);
  const quantityChanged = editedQuantity !== loadedQuantity;

  return isEditMode
    ? {
        price: form.price === "" ? null : Number(form.price),
        ...(!isCinemaListing && quantityChanged
          ? { quantity: editedQuantity, expectedQuantity: loadedQuantity }
          : {}),
        acceptedPaymentMethods: form.acceptedPaymentMethods,
        img: images[0] || null,
        img2: images[1] || null,
        ...(form.categoryIds.length === 0 &&
        storeAreas.length > 1 &&
        form.areaId !== "" &&
        Number(form.areaId) !== Number(loadedAreaId)
          ? { areaId: Number(form.areaId) }
          : {}),
        ...(form.isConsignment
          ? { supplierWallet: form.supplierWallet.trim() }
          : {}),
      }
    : {
        title: form.title,
        description: form.description,
        price: form.price === "" ? null : Number(form.price),
        quantity: isCinemaListing
          ? null
          : form.quantity === ""
            ? null
            : Number(form.quantity),
        acceptedPaymentMethods: form.acceptedPaymentMethods,
        type: isEventListing
          ? "normal"
          : isPublicStore === true
            ? form.type
            : "normal",
        eventStage: isEventListing ? form.eventStage : null,
        eventDate: isEventListing ? form.eventDate : null,
        ...(isCinemaListing
          ? { admissionKind: "CINEMA", cinemaScreening }
          : {}),
        vendor: form.vendor,
        isNew: form.isNew,
        isConsignment: form.isConsignment,
        supplierWallet: form.isConsignment ? form.supplierWallet : null,
        img: images[0] || null,
        img2: images[1] || null,
        categories: form.categoryIds.map(Number),
        subCategories: form.subCategoryIds.map(Number),
        ...(!form.categoryIds.length && form.areaId !== ""
          ? { areaId: Number(form.areaId) }
          : {}),
      };
}
