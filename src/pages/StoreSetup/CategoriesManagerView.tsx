import type { Dispatch, SetStateAction } from "react";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { Alert, Button } from "@mui/material";
import type {
  MerchantCategory,
  MerchantSubCategory,
} from "../../api/storeCatalogSchemas";
import type useCategoryManagerActions from "./useCategoryManagerActions";
import type useSubCategoryManagerActions from "./useSubCategoryManagerActions";
import { EntitySection } from "./CategoryEntitySection";
import CategoryDeleteDialog from "./CategoryDeleteDialog";

export type Identifier = string | number;
export type StoreArea = { id: Identifier; name: string };
export type PendingDelete = {
  kind: "category" | "sub-category";
  id: Identifier;
  title?: string;
};
export type EntityItem = {
  id: Identifier;
  title: string;
  img?: string;
  areaId?: Identifier | null;
};

interface CategoriesManagerViewProps {
  categories: MerchantCategory[] | null;
  subCategories: MerchantSubCategory[] | null;
  areas: StoreArea[] | null;
  areasLoading: boolean;
  areasError: string;
  error: string | null;
  creatingCategory: boolean;
  creatingSubCategory: boolean;
  deletingCategoryId: Identifier | null;
  deletingSubCategoryId: Identifier | null;
  updatingCategoryImageId: Identifier | null;
  movingCategoryId: Identifier | null;
  recentlyMovedCategoryId: Identifier | null;
  pendingDelete: PendingDelete | null;
  setPendingDelete: Dispatch<SetStateAction<PendingDelete | null>>;
  categoryActions: ReturnType<typeof useCategoryManagerActions>;
  subCategoryActions: ReturnType<typeof useSubCategoryManagerActions>;
}

function categoryItems(
  categories: MerchantCategory[] | null,
): EntityItem[] | null {
  return (
    categories?.map((category) => ({
      id: category.id,
      title: category.title ?? "",
      img: category.img ?? undefined,
      areaId: category.areaId,
    })) ?? null
  );
}

function subCategoryItems(
  subCategories: MerchantSubCategory[] | null,
): EntityItem[] | null {
  return (
    subCategories?.map((subCategory) => ({
      id: subCategory.id,
      title: subCategory.title ?? "",
    })) ?? null
  );
}

export default function CategoriesManagerView({
  categories,
  subCategories,
  areas,
  areasLoading,
  areasError,
  error,
  creatingCategory,
  creatingSubCategory,
  deletingCategoryId,
  deletingSubCategoryId,
  updatingCategoryImageId,
  movingCategoryId,
  recentlyMovedCategoryId,
  pendingDelete,
  setPendingDelete,
  categoryActions,
  subCategoryActions,
}: CategoriesManagerViewProps) {
  const { t } = useTranslation();
  const visibleCategories = categoryItems(categories);
  const visibleSubCategories = subCategoryItems(subCategories);

  return (
    <>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      {areasError && (
        <Alert
          severity="error"
          sx={{ mb: 2 }}
          action={
            <Button
              color="inherit"
              size="small"
              onClick={categoryActions.retryAreas}
              disabled={areasLoading}
            >
              {t("merchant.categoriesManagerView.retry")}
            </Button>
          }
        >
          {areasError}{" "}
          {t("merchant.categoriesManagerView.categoryCreationIsPausedUntil")}
        </Alert>
      )}
      <EntitySection
        label={t("merchant.categoriesManagerView.categories")}
        itemLabel="category"
        description={t(
          "merchant.categoriesManagerView.howBuyersBrowseYourStore",
        )}
        // Wait for areas too, so the list doesn't reflow under new headings.
        items={areas === null ? null : visibleCategories}
        error={error}
        onCreate={categoryActions.handleCreateCategory}
        onDelete={(item) => setPendingDelete({ ...item, kind: "category" })}
        creating={creatingCategory}
        deletingId={deletingCategoryId}
        withImage
        onUpdateImage={categoryActions.handleUpdateCategoryImage}
        updatingImageId={updatingCategoryImageId}
        areas={areas}
        areasReady={!areasLoading && areas !== null}
        onMoveArea={categoryActions.handleMoveCategoryArea}
        movingId={movingCategoryId}
        recentlyMovedId={recentlyMovedCategoryId}
      />
      <EntitySection
        label={t("merchant.categoriesManagerView.subCategories")}
        itemLabel="sub-category"
        description={t(
          "merchant.categoriesManagerView.optionalFinerSplitWithinA",
        )}
        items={visibleSubCategories}
        error={error}
        onCreate={subCategoryActions.handleCreateSubCategory}
        onDelete={(item) => setPendingDelete({ ...item, kind: "sub-category" })}
        creating={creatingSubCategory}
        deletingId={deletingSubCategoryId}
      />

      <CategoryDeleteDialog
        pendingDelete={pendingDelete}
        busy={deletingCategoryId !== null || deletingSubCategoryId !== null}
        onConfirm={
          pendingDelete?.kind === "category"
            ? categoryActions.handleDeleteCategory
            : subCategoryActions.handleDeleteSubCategory
        }
        onClose={() => setPendingDelete(null)}
      />
    </>
  );
}
