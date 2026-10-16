const CATEGORY_ARTWORK_COUNT = 10;

type CategoryIdentity = {
  id?: string | number;
  title?: string | null;
};

export type CategoryArtwork = {
  src: string;
  variation: number;
};

function categoryHash(category: CategoryIdentity) {
  const identity = String(category.id ?? category.title ?? "category")
    .normalize("NFKC")
    .trim()
    .toLocaleLowerCase();
  let hash = 0;

  for (const character of identity) {
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  }

  return hash;
}

export function generatedCategoryArtwork(
  category: CategoryIdentity,
  position: number,
  usedArtwork: Set<number>,
): CategoryArtwork {
  const hash = categoryHash(category);
  const start = (hash + position) % CATEGORY_ARTWORK_COUNT;

  // Probe for a free illustration so a hash collision cannot repeat a tile.
  for (let offset = 0; offset < CATEGORY_ARTWORK_COUNT; offset += 1) {
    const artworkNumber = ((start + offset) % CATEGORY_ARTWORK_COUNT) + 1;

    if (!usedArtwork.has(artworkNumber)) {
      usedArtwork.add(artworkNumber);
      return {
        src: `/img/category-muse-${String(artworkNumber).padStart(2, "0")}.webp`,
        variation: 0,
      };
    }
  }

  // Keep even very long category strips visually distinct after all curated
  // illustrations have been assigned.
  const artworkNumber = (start % CATEGORY_ARTWORK_COUNT) + 1;
  return {
    src: `/img/category-muse-${String(artworkNumber).padStart(2, "0")}.webp`,
    variation: position + 1,
  };
}
