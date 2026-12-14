import i18n from "../../i18n";
import "../../i18n/lazy";
import { screeningPayload } from "../../lib/cinema";
import { asApiError } from "../../lib/apiErrorMessage";
import { isSolanaAddress } from "../../lib/solanaAddress";
import type { CinemaForm } from "../../lib/cinema";
import type { ProductDraft } from "./useProductDraft";

/** What the form must supply to validate a submission. */
export interface ProductValidationContext {
  isEditMode: boolean;
  loadedProductId: string | null;
  id: string | undefined;
  productLoadError: string;
  /** null until the store profile has loaded. */
  isEventListing: boolean | null;
  storeLookupFailed: boolean;
  isUploadingImage: boolean;
  hasCinemaCategory: boolean;
  hasNonCinemaCategory: boolean;
  findMissingFields: () => Array<[string, string]>;
  fail: (message: string, fieldId?: string) => void;
  isCinemaListing: boolean;
  isFashionListing: boolean;
  isSneakerListing?: boolean;
  cinemaForm: CinemaForm;
  form: ProductDraft;
}

/** What the form must supply to build the create/update payload. */
export interface ProductFieldsContext {
  isEditMode: boolean;
  isCinemaListing: boolean;
  isFashionListing: boolean;
  isSneakerListing?: boolean;
  form: ProductDraft;
  loadedQuantity: number | null;
  loadedAreaId: string | number | null;
  storeAreas: unknown[];
  images: string[];
  isEventListing: boolean | null;
  isPublicStore: boolean | null;
  cinemaScreening: ReturnType<typeof screeningPayload> | undefined;
}

import { listingSizes } from "./productFormClassification";

export function validateProductSubmission(options: ProductValidationContext) {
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
    isFashionListing,
    isSneakerListing = false,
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

  const missing = findMissingFields() as Array<[string, string]>;
  if (missing.length) {
    fail(
      i18n.t("merchantMsg.pleaseFill", {
        fields: missing.map(([label]) => label).join(", "),
      }),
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
      const error = asApiError(caught);
      fail(
        error.message || "Check the screening details.",
        "cinema-movieTitle",
      );
      return { valid: false };
    }
  }
  const fashionInventory =
    isFashionListing && form.sizes.length && form.sizeInventory === null
      ? Object.fromEntries(form.sizes.map((size) => [size, 100]))
      : form.sizeInventory;
  const sizeInventoryTotal =
    (isSneakerListing && form.sizeInventory !== null) ||
    (isFashionListing && fashionInventory !== null)
      ? Object.values(fashionInventory ?? form.sizeInventory ?? {}).reduce(
          (sum, count) => sum + count,
          0,
        )
      : null;
  const quantity = isCinemaListing
    ? 0
    : (sizeInventoryTotal ?? Number(form.quantity));
  if (!Number.isInteger(quantity) || quantity < 0) {
    fail("Quantity must be a whole number, 0 or more.", "quantity");
    return { valid: false };
  }
  if (
    (isSneakerListing || isFashionListing) &&
    (isSneakerListing ? form.sizeInventory !== null : fashionInventory !== null)
  ) {
    const inventory = isFashionListing ? fashionInventory : form.sizeInventory;
    const inventorySizes = Object.keys(inventory!);
    const total = Object.values(inventory!).reduce(
      (sum, count) => sum + Number(count),
      0,
    );
    if (
      inventorySizes.length !== form.sizes.length ||
      inventorySizes.some((size) => !form.sizes.includes(size)) ||
      Object.values(inventory!).some(
        (count) => !Number.isInteger(count) || count < 0,
      )
    ) {
      fail(i18n.t("merchant.productSizesField.enterStockForEverySize"));
      return { valid: false };
    }
    if (
      total !== quantity ||
      (form.legacySizeInventoryQuantity !== null &&
        total !== form.legacySizeInventoryQuantity)
    ) {
      fail(
        i18n.t("merchant.productSizesField.stockTotalMustMatch", {
          quantity:
            form.legacySizeInventoryQuantity === null
              ? quantity
              : form.legacySizeInventoryQuantity,
        }),
      );
      return { valid: false };
    }
  }
  if (form.isConsignment) {
    if (!isSolanaAddress(form.supplierWallet.trim())) {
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

export function buildProductFields(options: ProductFieldsContext) {
  const {
    isEditMode,
    isCinemaListing,
    isFashionListing,
    isSneakerListing = false,
    form,
    loadedQuantity,
    loadedAreaId,
    storeAreas,
    images,
    isEventListing,
    isPublicStore,
    cinemaScreening,
  } = options;
  const fashionInventory =
    isFashionListing && form.sizes.length && form.sizeInventory === null
      ? Object.fromEntries(form.sizes.map((size) => [size, 100]))
      : form.sizeInventory;
  const editedQuantity = form.quantity === "" ? null : Number(form.quantity);
  const sizeInventoryTotal =
    (isSneakerListing && form.sizeInventory !== null) ||
    (isFashionListing && fashionInventory !== null)
      ? Object.values(fashionInventory ?? form.sizeInventory ?? {}).reduce(
          (sum, count) => sum + count,
          0,
        )
      : null;
  const quantity = sizeInventoryTotal ?? editedQuantity;
  const quantityChanged = quantity !== loadedQuantity;
  const sizeInventoryFields =
    (isSneakerListing && form.sizeInventory !== null) ||
    (isFashionListing && fashionInventory !== null)
      ? { sizeInventory: fashionInventory }
      : {};

  return isEditMode
    ? {
        price: form.price === "" ? null : Number(form.price),
        discountPercent: Number(form.discountPercent),
        ...(!isCinemaListing &&
        (quantityChanged || Object.keys(sizeInventoryFields).length > 0)
          ? { quantity, expectedQuantity: loadedQuantity }
          : {}),
        ...sizeInventoryFields,
        acceptedPaymentMethods: form.acceptedPaymentMethods,
        description: form.description,
        musicLink: form.musicLink.trim() || null,
        locationLink: form.locationLink.trim() || null,
        img: images[0] || null,
        img2: images[1] || null,
        categories: form.categoryIds.map(Number),
        subCategories: form.subCategoryIds.map(Number),
        sizes: listingSizes(form.sizes, { isFashionListing, isSneakerListing }),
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
        discountPercent: Number(form.discountPercent),
        quantity: isCinemaListing ? null : quantity === null ? null : quantity,
        acceptedPaymentMethods: form.acceptedPaymentMethods,
        type: isEventListing
          ? "normal"
          : isPublicStore === true
            ? form.type
            : "normal",
        eventStage: isEventListing ? form.eventStage : null,
        eventDate: isEventListing ? form.eventDate : null,
        musicLink: isEventListing ? form.musicLink.trim() || null : null,
        locationLink: isEventListing ? form.locationLink.trim() || null : null,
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
        sizes: listingSizes(form.sizes, { isFashionListing, isSneakerListing }),
        ...sizeInventoryFields,
        ...(!form.categoryIds.length && form.areaId !== ""
          ? { areaId: Number(form.areaId) }
          : {}),
      };
}
