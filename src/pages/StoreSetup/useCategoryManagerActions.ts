import type { Dispatch, SetStateAction } from "react";
import i18n from "../../i18n";
import "../../i18n/lazy";
import {
  createCategory,
  updateCategory,
  deleteCategory,
} from "../../api/storeApi";
import type { MerchantCategory } from "../../api/storeCatalogSchemas";
import { asApiError } from "../../lib/apiErrorMessage";
import { queryClient } from "../../lib/queryClient";

type Identifier = MerchantCategory["id"];
type PendingDelete =
  | { kind: "category"; id: Identifier; title?: string }
  | { kind: "sub-category"; id: Identifier; title?: string };
type IdentifierSetter = Dispatch<SetStateAction<Identifier | null>>;

interface Options {
  pendingDelete: PendingDelete | null;
  setPendingDelete: Dispatch<SetStateAction<PendingDelete | null>>;
  setCategories: Dispatch<SetStateAction<MerchantCategory[] | null>>;
  setError: Dispatch<SetStateAction<string | null>>;
  loadCategories: () => Promise<unknown>;
  loadAreas: () => Promise<unknown>;
  setCreatingCategory: Dispatch<SetStateAction<boolean>>;
  setDeletingCategoryId: IdentifierSetter;
  setUpdatingCategoryImageId: IdentifierSetter;
  setMovingCategoryId: IdentifierSetter;
  setRecentlyMovedCategoryId: IdentifierSetter;
}

export default function useCategoryManagerActions({
  pendingDelete,
  setPendingDelete,
  setCategories,
  setError,
  loadCategories,
  loadAreas,
  setCreatingCategory,
  setDeletingCategoryId,
  setUpdatingCategoryImageId,
  setMovingCategoryId,
  setRecentlyMovedCategoryId,
}: Options) {
  const handleCreateCategory = async (
    fields: Parameters<typeof createCategory>[0],
    idempotencyKey?: string,
  ) => {
    setCreatingCategory(true);
    setError(null);
    try {
      await createCategory(fields, idempotencyKey);
      await queryClient.invalidateQueries({ queryKey: ["categories"] });
      await loadCategories();
    } catch (err) {
      const error = asApiError(err);
      setError(
        error?.response?.data?.message ||
          i18n.t("merchant.useCategoryManagerActions.couldNotAddThatCategory"),
      );
      throw err;
    } finally {
      setCreatingCategory(false);
    }
  };

  const handleUpdateCategoryImage = async (
    id: Identifier,
    img: string | null | undefined,
  ) => {
    setUpdatingCategoryImageId(id);
    setError(null);
    try {
      const updated = await updateCategory(id, { img: img || "" });
      await queryClient.invalidateQueries({ queryKey: ["categories"] });
      setCategories(
        (previous) =>
          previous?.map((category) =>
            category.id === id ? { ...category, img: updated.img } : category,
          ) ?? null,
      );
    } catch (err) {
      const error = asApiError(err);
      setError(
        error?.response?.data?.message ||
          i18n.t(
            "merchant.useCategoryManagerActions.couldNotUpdateThatCategory",
          ),
      );
      throw err;
    } finally {
      setUpdatingCategoryImageId(null);
    }
  };

  const handleMoveCategoryArea = async (
    id: Identifier,
    areaId: Identifier | null,
  ) => {
    setMovingCategoryId(id);
    setError(null);
    try {
      const updated = await updateCategory(id, { areaId });
      await queryClient.invalidateQueries({ queryKey: ["categories"] });
      setCategories(
        (previous) =>
          previous?.map((category) =>
            category.id === id
              ? { ...category, areaId: updated.areaId }
              : category,
          ) ?? null,
      );
      setRecentlyMovedCategoryId(id);
      window.setTimeout(() => setRecentlyMovedCategoryId(null), 520);
    } catch (err) {
      const error = asApiError(err);
      setError(
        error?.response?.data?.message ||
          i18n.t("merchant.useCategoryManagerActions.couldNotMoveThatCategory"),
      );
    } finally {
      setMovingCategoryId(null);
    }
  };

  const handleDeleteCategory = async () => {
    if (pendingDelete?.kind !== "category") return;
    const { id } = pendingDelete;
    setDeletingCategoryId(id);
    try {
      await deleteCategory(id);
      await queryClient.invalidateQueries({ queryKey: ["categories"] });
      setCategories(
        (previous) =>
          previous?.filter((category) => category.id !== id) ?? null,
      );
    } catch (err) {
      const error = asApiError(err);
      setError(
        error?.response?.data?.message ||
          i18n.t(
            "merchant.useCategoryManagerActions.couldNotDeleteThatCategory",
          ),
      );
    } finally {
      setDeletingCategoryId(null);
      setPendingDelete(null);
    }
  };

  const retryAreas = async () => {
    setError(null);
    try {
      await loadAreas();
    } catch {
      // The area error remains visible with a retry action.
    }
  };

  return {
    handleCreateCategory,
    handleUpdateCategoryImage,
    handleMoveCategoryArea,
    handleDeleteCategory,
    retryAreas,
  };
}
