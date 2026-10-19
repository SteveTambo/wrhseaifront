import type { Dispatch, SetStateAction } from "react";
import i18n from "../../i18n";
import "../../i18n/lazy";
import { createSubCategory, deleteSubCategory } from "../../api/storeApi";
import type { MerchantSubCategory } from "../../api/storeCatalogSchemas";
import { asApiError } from "../../lib/apiErrorMessage";
import { queryClient } from "../../lib/queryClient";

type Identifier = MerchantSubCategory["id"];
type PendingDelete =
  | { kind: "category"; id: Identifier; title?: string }
  | { kind: "sub-category"; id: Identifier; title?: string };

interface Options {
  pendingDelete: PendingDelete | null;
  setPendingDelete: Dispatch<SetStateAction<PendingDelete | null>>;
  setSubCategories: Dispatch<SetStateAction<MerchantSubCategory[] | null>>;
  setError: Dispatch<SetStateAction<string | null>>;
  loadSubCategories: () => Promise<unknown>;
  setCreatingSubCategory: Dispatch<SetStateAction<boolean>>;
  setDeletingSubCategoryId: Dispatch<SetStateAction<Identifier | null>>;
}

export default function useSubCategoryManagerActions({
  pendingDelete,
  setPendingDelete,
  setSubCategories,
  setError,
  loadSubCategories,
  setCreatingSubCategory,
  setDeletingSubCategoryId,
}: Options) {
  const handleCreateSubCategory = async (
    fields: Parameters<typeof createSubCategory>[0],
    idempotencyKey?: string,
  ) => {
    setCreatingSubCategory(true);
    setError(null);
    try {
      await createSubCategory(fields, idempotencyKey);
      await queryClient.invalidateQueries({ queryKey: ["subCategories"] });
      await loadSubCategories();
    } catch (err) {
      const error = asApiError(err);
      setError(
        error?.response?.data?.message ||
          i18n.t("merchant.useSubCategoryManagerActions.couldNotAddThatSub"),
      );
      throw err;
    } finally {
      setCreatingSubCategory(false);
    }
  };

  const handleDeleteSubCategory = async () => {
    if (pendingDelete?.kind !== "sub-category") return;
    const { id } = pendingDelete;
    setDeletingSubCategoryId(id);
    try {
      await deleteSubCategory(id);
      await queryClient.invalidateQueries({ queryKey: ["subCategories"] });
      setSubCategories(
        (previous) =>
          previous?.filter((subcategory) => subcategory.id !== id) ?? null,
      );
    } catch (err) {
      const error = asApiError(err);
      setError(
        error?.response?.data?.message ||
          i18n.t("merchant.useSubCategoryManagerActions.couldNotDeleteThatSub"),
      );
    } finally {
      setDeletingSubCategoryId(null);
      setPendingDelete(null);
    }
  };

  return { handleCreateSubCategory, handleDeleteSubCategory };
}
