import type { MerchantCategory } from "../../api/storeCatalogSchemas";
import type { StoreProfile } from "../../api/storeProfileApi";
import type { ProductDraft } from "./useProductDraft";
import { FASHION_SIZES } from "../../lib/fashionSizes";

const EVENTS_AREA_SLUG = "events";
type StoreArea = NonNullable<StoreProfile["areas"]>[number];

export function resolveEventListing({
  isEventsStore,
  storeLookupFailed,
  wasEventListing,
  storeAreas,
  categoriesLoaded,
  categories,
  form,
}: {
  isEventsStore: boolean | null;
  storeLookupFailed: boolean;
  wasEventListing: boolean;
  storeAreas: StoreArea[];
  categoriesLoaded: boolean;
  categories: MerchantCategory[];
  form: ProductDraft;
}): boolean | null {
  if (isEventsStore === null) return null;
  if (!isEventsStore) return storeLookupFailed ? wasEventListing : false;
  if (storeAreas.length <= 1) return true;
  if (!categoriesLoaded) return null;

  const eventsAreaIds = new Set(
    storeAreas
      .filter((area) => area.slug === EVENTS_AREA_SLUG)
      .map((area) => area.id),
  );
  const ticked = categories.filter((category) =>
    form.categoryIds.includes(String(category.id)),
  );

  return ticked.length === 0
    ? storeAreas.some(
        (area) =>
          area.slug === EVENTS_AREA_SLUG &&
          String(area.id) === String(form.areaId),
      ) || wasEventListing
    : ticked.some(
        (category) =>
          (category.areaId != null && eventsAreaIds.has(category.areaId)) ||
          (category.areaId == null &&
            storeAreas.some((area) => area.slug === EVENTS_AREA_SLUG)),
      );
}

const SHOE_SIZE = /^EU (?:3[5-9]|4[0-8])$/;

/**
 * The sizes a listing may carry. One array backs both size pickers, so a size
 * ticked before the merchant switched between Fashion and Sneakers is still in
 * the form; it must neither satisfy the "pick a shoe size" check nor be sent.
 */
export function listingSizes(
  sizes: string[],
  kind: { isFashionListing: boolean; isSneakerListing: boolean },
): string[] {
  if (kind.isSneakerListing)
    return sizes.filter((size) => SHOE_SIZE.test(size));
  if (kind.isFashionListing)
    return sizes.filter((size) => FASHION_SIZES.includes(size));
  return [];
}
