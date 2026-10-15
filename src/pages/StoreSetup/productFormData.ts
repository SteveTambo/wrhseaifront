/** @param {string | Date | null | undefined} value */
export function dateInputValue(value: string | Date | null | undefined) {
  return value ? new Date(value).toISOString().slice(0, 10) : "";
}

/** The listing fields the edit form starts from. */
export interface ProductListing {
  title?: string;
  description?: string;
  price?: number | string | null;
  quantity?: number | string | null;
  acceptedPaymentMethods?: string[];
  type?: string;
  eventStage?: string;
  eventDate?: string | Date | null;
  vendor?: string;
  isNew?: boolean;
  isConsignment?: boolean;
  supplierWallet?: string | null;
  areaId?: string | number | null;
  categories?: Array<{ id: string | number }>;
  subCategories?: Array<{ id: string | number }>;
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
      (category: { id: string | number }) => String(category.id),
    ),
    subCategoryIds: (product.subCategories || []).map(
      (subcategory: { id: string | number }) => String(subcategory.id),
    ),
  };
}
