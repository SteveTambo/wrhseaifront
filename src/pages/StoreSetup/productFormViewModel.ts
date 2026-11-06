import type { MerchantCategory } from "../../api/storeCatalogSchemas";
import type { StoreProfile } from "../../api/storeProfileApi";
import type { CinemaForm } from "../../lib/cinema";
import type { ProductDraft } from "./useProductDraft";
import { listingSizes, resolveEventListing } from "./productFormClassification";

interface ListingContext {
  isEventsStore: boolean | null;
  storeLookupFailed: boolean;
  wasEventListing: boolean;
  storeAreas: NonNullable<StoreProfile["areas"]>;
  categoriesLoaded: boolean;
  categories: MerchantCategory[];
  form: ProductDraft;
  cinemaForm: CinemaForm;
}

export function getProductListingFlags({
  isEventsStore,
  storeLookupFailed,
  wasEventListing,
  storeAreas,
  categoriesLoaded,
  categories,
  form,
  cinemaForm,
}: ListingContext) {
  const isEventListing = resolveEventListing({
    isEventsStore,
    storeLookupFailed,
    wasEventListing,
    storeAreas,
    categoriesLoaded,
    categories,
    form,
  });
  const selectedCategoryAreas = categories
    .filter((category) => form.categoryIds.includes(String(category.id)))
    .map((category) => String(category.areaId));
  const cinemaArea = storeAreas.find((area) => area.slug === "cinema");
  const isCinemaListing =
    Boolean(
      cinemaArea &&
      (selectedCategoryAreas.includes(String(cinemaArea.id)) ||
        (!form.categoryIds.length &&
          (String(form.areaId) === String(cinemaArea.id) ||
            storeAreas.length === 1))),
    ) || Boolean(cinemaForm.id);
  const hasCinemaCategory =
    cinemaArea != null && selectedCategoryAreas.includes(String(cinemaArea.id));
  const hasNonCinemaCategory =
    cinemaArea != null &&
    selectedCategoryAreas.some((areaId) => areaId !== String(cinemaArea.id));
  const fashionArea = storeAreas.find((area) => area.slug === "fashion");
  const isFashionListing = Boolean(
    fashionArea &&
    (selectedCategoryAreas.includes(String(fashionArea.id)) ||
      (!form.categoryIds.length &&
        (String(form.areaId) === String(fashionArea.id) ||
          (storeAreas.length === 1 && !isCinemaListing)))),
  );
  const sneakersArea = storeAreas.find((area) => area.slug === "sneakers");
  const isSneakerListing = Boolean(
    sneakersArea &&
    (selectedCategoryAreas.includes(String(sneakersArea.id)) ||
      (!form.categoryIds.length &&
        (String(form.areaId) === String(sneakersArea.id) ||
          (storeAreas.length === 1 && !isCinemaListing)))),
  );

  return {
    isEventListing,
    isCinemaListing,
    hasCinemaCategory,
    hasNonCinemaCategory,
    isFashionListing,
    isSneakerListing,
  };
}

interface MissingFieldsOptions {
  form: ProductDraft;
  isEditMode: boolean;
  isCinemaListing: boolean;
  isSneakerListing?: boolean;
  isEventListing: boolean | null;
  storeAreas: NonNullable<StoreProfile["areas"]>;
}

export function findMissingProductFields({
  form,
  isEditMode,
  isCinemaListing,
  isSneakerListing = false,
  isEventListing,
  storeAreas,
}: MissingFieldsOptions): Array<[string, string]> {
  const missing: Array<[string, string]> = [];
  const blank = (value: unknown) => String(value ?? "").trim() === "";
  if (!isEditMode && blank(form.title)) missing.push(["Title", "title"]);
  if (blank(form.price)) missing.push(["Price", "price"]);
  if (!isCinemaListing && blank(form.quantity))
    missing.push(["Quantity in stock", "quantity"]);
  if (
    isSneakerListing &&
    listingSizes(form.sizes, { isFashionListing: false, isSneakerListing })
      .length === 0
  ) {
    missing.push(["Available shoe sizes", "sizes"]);
  }
  if (!isEditMode && isEventListing && blank(form.eventDate)) {
    missing.push(["Event end date", "eventDate"]);
  }
  if (
    form.categoryIds.length === 0 &&
    storeAreas.length > 1 &&
    blank(form.areaId)
  ) {
    missing.push(["Store area", "productAreaId"]);
  }
  if (form.isConsignment && blank(form.supplierWallet)) {
    missing.push(["Supplier wallet address", "supplierWallet"]);
  }
  return missing;
}

/** Memoised missing-field checker for the product create/edit form. */
export function createProductFormMissingFieldsFinder(
  form: MissingFieldsOptions["form"],
  isEditMode: boolean,
  isCinemaListing: boolean,
  isSneakerListing: boolean,
  isEventListing: MissingFieldsOptions["isEventListing"],
  storeAreas: MissingFieldsOptions["storeAreas"],
) {
  return () =>
    findMissingProductFields({
      form,
      isEditMode,
      isCinemaListing,
      isSneakerListing,
      isEventListing,
      storeAreas,
    });
}
