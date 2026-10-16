type Category = {
  id: string | number;
  categoryIds?: Array<string | number>;
};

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
