const CATEGORY_ARTWORK_COUNT = 6;

type CategoryIdentity = {
  id?: string | number;
  title?: string | null;
};

export function generatedCategoryArtwork(
  category: CategoryIdentity,
  position: number,
) {
  const identity = String(category.id ?? category.title ?? "category")
    .normalize("NFKC")
    .trim()
    .toLocaleLowerCase();
  let hash = 0;

  for (const character of identity) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  }

  const artworkNumber = ((hash + position) % CATEGORY_ARTWORK_COUNT) + 1;
  return `/img/category-muse-${String(artworkNumber).padStart(2, "0")}.webp`;
}
