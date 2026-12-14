import { isFashionSize } from "../../lib/fashionSizes";
/** @param {string | Date | null | undefined} value */
export function dateInputValue(value: string | Date | null | undefined) {
  return value ? new Date(value).toISOString().slice(0, 10) : "";
}

/** The listing fields the edit form starts from. */
export interface ProductListing {
  title?: string | null;
  description?: string | null;
  price?: number | string | null;
  discountPercent?: number | string | null;
  quantity?: number | string | null;
  acceptedPaymentMethods?: string[] | null;
  type?: string | null;
  eventStage?: string | null;
  eventDate?: string | Date | null;
  musicLink?: string | null;
  locationLink?: string | null;
  vendor?: string | null;
  isNew?: boolean | null;
  isConsignment?: boolean | null;
  supplierWallet?: string | null;
  areaId?: string | number | null;
  categories?: Array<Record<string, unknown>> | null;
  subCategories?: Array<Record<string, unknown>> | null;
  sizes?: string[] | null;
  sizeInventory?: Record<string, number> | null;
}

// A listing from before per-size stock has one total and no per-size figures.
// Spread that real total across its sizes (the first sizes take any remainder)
// so opening and saving it never changes how much is in stock. Only a listing
// with no stock figure at all falls back to the 100 units new sizes start with.
function legacySizeInventory(
  sizes: string[],
  quantity: number | string | null | undefined,
): Record<string, number> {
  const total = quantity == null || quantity === "" ? NaN : Number(quantity);
  if (!Number.isInteger(total) || total < 0) {
    return Object.fromEntries(sizes.map((size) => [size, 100]));
  }
  const share = Math.floor(total / sizes.length);
  const remainder = total % sizes.length;
  return Object.fromEntries(
    sizes.map((size, index) => [size, share + (index < remainder ? 1 : 0)]),
  );
}

export function productDraftFromListing(product: ProductListing) {
  const sizes = Array.isArray(product.sizes) ? product.sizes : [];
  const sizeInventory =
    product.sizeInventory && typeof product.sizeInventory === "object"
      ? product.sizeInventory
      : sizes.length && sizes.every(isFashionSize)
        ? legacySizeInventory(sizes, product.quantity)
        : null;
  return {
    title: product.title || "",
    description: product.description || "",
    price: product.price ?? "",
    discountPercent: product.discountPercent ?? 0,
    quantity:
      product.sizeInventory == null && sizeInventory
        ? Object.values(sizeInventory).reduce((sum, count) => sum + count, 0)
        : (product.quantity ?? ""),
    acceptedPaymentMethods: product.acceptedPaymentMethods?.length
      ? product.acceptedPaymentMethods
      : ["USDC"],
    type: product.type || "normal",
    eventStage: product.eventStage || "upcoming",
    eventDate: dateInputValue(product.eventDate),
    musicLink: product.musicLink || "",
    locationLink: product.locationLink || "",
    vendor: product.vendor || "",
    isNew: !!product.isNew,
    isConsignment: !!product.isConsignment,
    supplierWallet: product.supplierWallet || "",
    areaId: product.areaId == null ? "" : String(product.areaId),
    categoryIds: (product.categories || []).map(
      (category: Record<string, unknown>) => String(category.id),
    ),
    subCategoryIds: (product.subCategories || []).map(
      (subcategory: Record<string, unknown>) => String(subcategory.id),
    ),
    sizes,
    sizeInventory,
    legacySizeInventoryQuantity:
      Array.isArray(product.sizes) &&
      product.sizes.some((size) => size.startsWith("EU ")) &&
      (!product.sizeInventory || typeof product.sizeInventory !== "object")
        ? Number(product.quantity ?? 0)
        : null,
  };
}
