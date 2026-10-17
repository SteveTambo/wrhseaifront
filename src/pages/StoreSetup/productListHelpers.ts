import type { ProductItem } from "./productListTypes";

export function filterProductItems(items: ProductItem[], search: string) {
  const query = search.trim().toLowerCase();
  return query
    ? items.filter((item) => item.title?.toLowerCase().includes(query))
    : items;
}

export const pinnedFirst = (items: ProductItem[] = []) =>
  [...items].sort(
    (left, right) =>
      Number(right?.isPinned === true) - Number(left?.isPinned === true),
  );
