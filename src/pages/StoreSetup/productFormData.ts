import { SHOE_SIZE_SYSTEMS, type ShoeSizeSystem } from "../../lib/shoeSizes";

/** @param {string | Date | null | undefined} value */
export function dateInputValue(value: string | Date | null | undefined) {
  return value ? new Date(value).toISOString().slice(0, 10) : "";
}

/** The listing fields the edit form starts from. */
export interface ProductListing {
  title?: string | null;
  description?: string | null;
  price?: number | string | null;
  quantity?: number | string | null;
  acceptedPaymentMethods?: string[] | null;
  type?: string | null;
  eventStage?: string | null;
  eventDate?: string | Date | null;
  vendor?: string | null;
  isNew?: boolean | null;
  isConsignment?: boolean | null;
  supplierWallet?: string | null;
  areaId?: string | number | null;
  categories?: Array<Record<string, unknown>> | null;
  subCategories?: Array<Record<string, unknown>> | null;
  sizes?: string[] | null;
  shoeSizeSystem?: ShoeSizeSystem | null;
  sizeInventory?: Record<string, number> | null;
}

export function productDraftFromListing(product: ProductListing) {
  return {
    title: product.title || "",
    description: product.description || "",
    price: product.price ?? "",
    quantity: product.quantity ?? "",
    acceptedPaymentMethods: product.acceptedPaymentMethods?.length
      ? product.acceptedPaymentMethods
      : ["USDC"],
    type: product.type || "normal",
    eventStage: product.eventStage || "upcoming",
    eventDate: dateInputValue(product.eventDate),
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
    sizes: Array.isArray(product.sizes) ? product.sizes : [],
    shoeSizeSystem:
      SHOE_SIZE_SYSTEMS.find((system) => system === product.shoeSizeSystem) ??
      "EU",
    sizeInventory:
      product.sizeInventory && typeof product.sizeInventory === "object"
        ? product.sizeInventory
        : null,
    legacySizeInventoryQuantity:
      Array.isArray(product.sizes) &&
      product.sizes.some((size) => size.startsWith("EU ")) &&
      (!product.sizeInventory || typeof product.sizeInventory !== "object")
        ? Number(product.quantity ?? 0)
        : null,
  };
}
