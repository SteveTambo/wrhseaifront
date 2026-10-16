import { useEffect, useState } from "react";

type Category = {
  id: string | number;
  categoryIds?: Array<string | number>;
};

export function useAreaCategorySelection(slug: string | undefined) {
  const [activeCategoryId, setActiveCategoryId] = useState<
    string | number | null
  >(null);
  const [selectedSubCats, setSelectedSubCats] = useState<string[]>([]);

  useEffect(() => {
    setActiveCategoryId(null);
    setSelectedSubCats([]);
  }, [slug]);

  return {
    activeCategoryId,
    setActiveCategoryId,
    selectedSubCats,
    setSelectedSubCats,
  };
}

export function getAreaCategoryFilter(
  categories: Category[],
  activeCategoryId: string | number | null,
) {
  if (activeCategoryId === null) return {};

  const selectedCategory = categories.find(
    (category) => String(category.id) === String(activeCategoryId),
  );

  return {
    categoryIds: (selectedCategory?.categoryIds || [activeCategoryId]).join(
      ",",
    ),
  };
}
