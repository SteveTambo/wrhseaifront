// Category names are not unique in the API: a merchant can create the same
// title more than once, and can use that title in more than one area. Keep a
// single storefront tile for each visible title while retaining every id so
// the filter still includes products filed under any duplicate.
/**
 * @template {{id: string | number, title?: string | null, img?: string | null, [key: string]: any}} T
 * @param {T[]} categories
 * @returns {(T & {categoryIds: Array<string | number>})[]}
 */
export function groupStoreCategories(categories = []) {
  /** @type {Map<string, T & {categoryIds: Array<string | number>}>} */
  const groups = new Map();

  categories.forEach((category, index) => {
    if (!category || category.id == null) return;

    const title =
      typeof category.title === "string" ? category.title.trim() : "";
    const normalizedTitle = title
      .normalize("NFKC")
      .replace(/\s+/g, " ")
      .toLocaleLowerCase();
    const key = normalizedTitle || `untitled:${category.id ?? index}`;
    const existing = groups.get(key);

    if (existing) {
      if (
        !existing.categoryIds.some((id) => String(id) === String(category.id))
      ) {
        existing.categoryIds.push(category.id);
      }
      if (!existing.img && category.img) existing.img = category.img;
      return;
    }

    groups.set(key, {
      ...category,
      title: title || category.title,
      categoryIds: [category.id],
    });
  });

  return [...groups.values()];
}
