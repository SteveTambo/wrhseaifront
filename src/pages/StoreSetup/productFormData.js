/** @param {string | Date | null | undefined} value */
export function dateInputValue(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : "";
}

/** @param {any} product */
export function productDraftFromListing(product) {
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
      (/** @type {{id: string | number}} */ category) => String(category.id),
    ),
    subCategoryIds: (product.subCategories || []).map(
      (/** @type {{id: string | number}} */ subcategory) =>
        String(subcategory.id),
    ),
  };
}
