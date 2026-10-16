// @ts-nocheck
import React, { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Alert, Button } from "@mui/material";
import {
  fetchMyCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  fetchMySubCategories,
  createSubCategory,
  deleteSubCategory,
} from "../../api/storeApi";
import { fetchMyStoreProfile } from "../../api/storeProfileApi";
import { useStoreSession } from "./StoreSessionContext";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
import { queryClient } from "../../lib/queryClient";
import { EntitySection } from "./CategoryEntitySection";

// onCategoriesChange lets the setup wizard track whether any category
// exists without fetching again.
const CategoriesManager = ({ onCategoriesChange: wizardCategoriesChanged }) => {
  const { tenantSlug } = useStoreSession();
  const outletContext = useOutletContext() || {};
  const onCategoriesChange =
    wizardCategoriesChanged || outletContext.onCategoriesChange;

  const [categories, setCategories] = useState(null);
  const [subCategories, setSubCategories] = useState(null);
  // [] when there's no profile yet or it failed to load; filing is then off
  // and the API decides.
  const [areas, setAreas] = useState(null);
  const [areasLoading, setAreasLoading] = useState(true);
  const [areasError, setAreasError] = useState("");
  const [error, setError] = useState(null);
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [creatingSubCategory, setCreatingSubCategory] = useState(false);
  const [deletingCategoryId, setDeletingCategoryId] = useState(null);
  const [deletingSubCategoryId, setDeletingSubCategoryId] = useState(null);
  const [updatingCategoryImageId, setUpdatingCategoryImageId] = useState(null);
  const [movingCategoryId, setMovingCategoryId] = useState(null);
  const [recentlyMovedCategoryId, setRecentlyMovedCategoryId] = useState(null);
  // `kind` says which list the pending delete belongs to.
  const [pendingDelete, setPendingDelete] = useState(null);

  const loadCategories = () => fetchMyCategories().then(setCategories);
  const loadSubCategories = () => fetchMySubCategories().then(setSubCategories);
  const loadAreas = () => {
    setAreasLoading(true);
    setAreasError("");
    return (
      fetchMyStoreProfile()
        // `area` alone is an API still on single-area stores (mid-deploy).
        .then((store) =>
          setAreas(store?.areas ?? (store?.area ? [store.area] : [])),
        )
        .catch((err) => {
          setAreas(null);
          setAreasError(
            err?.response?.data?.message || "Could not load your store areas.",
          );
          throw err;
        })
        .finally(() => setAreasLoading(false))
    );
  };

  useEffect(() => {
    Promise.all([loadCategories(), loadSubCategories(), loadAreas()]).catch(
      (err) =>
        setError(err?.response?.data?.message || "Could not load categories."),
    );
  }, [tenantSlug]);

  useEffect(() => {
    if (categories !== null) onCategoriesChange?.(categories);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categories]);

  const handleCreateCategory = async (fields, idempotencyKey) => {
    setCreatingCategory(true);
    setError(null);
    try {
      await createCategory(fields, idempotencyKey);
      await queryClient.invalidateQueries({ queryKey: ["categories"] });
      await loadCategories();
    } catch (err) {
      setError(err?.response?.data?.message || "Could not add that category.");
      // Rethrow so handleAdd keeps the draft and key.
      throw err;
    } finally {
      setCreatingCategory(false);
    }
  };

  const retryAreas = async () => {
    setError(null);
    try {
      await loadAreas();
    } catch {
      // The area error stays visible with a retry action.
    }
  };

  // Always a string ("" clears it); the API schema doesn't accept null.
  const handleUpdateCategoryImage = async (id, img) => {
    setUpdatingCategoryImageId(id);
    setError(null);
    try {
      const updated = await updateCategory(id, { img: img || "" });
      await queryClient.invalidateQueries({ queryKey: ["categories"] });
      setCategories((prev) =>
        prev.map((c) => (c.id === id ? { ...c, img: updated.img } : c)),
      );
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          "Could not update that category's image.",
      );
      // Rethrow so the editor stays open.
      throw err;
    } finally {
      setUpdatingCategoryImageId(null);
    }
  };

  const handleMoveCategoryArea = async (id, areaId) => {
    setMovingCategoryId(id);
    setError(null);
    try {
      const updated = await updateCategory(id, { areaId });
      await queryClient.invalidateQueries({ queryKey: ["categories"] });
      setCategories((prev) =>
        prev.map((c) => (c.id === id ? { ...c, areaId: updated.areaId } : c)),
      );
      setRecentlyMovedCategoryId(id);
      window.setTimeout(() => setRecentlyMovedCategoryId(null), 520);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not move that category.");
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
      setCategories((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      setError(
        err?.response?.data?.message || "Could not delete that category.",
      );
    } finally {
      setDeletingCategoryId(null);
      // Close either way; the error shows in the Alert behind the dialog.
      setPendingDelete(null);
    }
  };

  const handleCreateSubCategory = async (fields, idempotencyKey) => {
    setCreatingSubCategory(true);
    setError(null);
    try {
      await createSubCategory(fields, idempotencyKey);
      await queryClient.invalidateQueries({ queryKey: ["subCategories"] });
      await loadSubCategories();
    } catch (err) {
      setError(
        err?.response?.data?.message || "Could not add that sub-category.",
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
      setSubCategories((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setError(
        err?.response?.data?.message || "Could not delete that sub-category.",
      );
    } finally {
      setDeletingSubCategoryId(null);
      setPendingDelete(null);
    }
  };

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
              onClick={retryAreas}
              disabled={areasLoading}
            >
              Retry
            </Button>
          }
        >
          {areasError} Category creation is paused until the area list loads.
        </Alert>
      )}
      <EntitySection
        label="Categories"
        itemLabel="category"
        description="How buyers browse your store, such as Sneakers and Hats. Each shows on the area page it's filed under."
        // Wait for areas too, so the list doesn't reflow under new headings.
        items={areas === null ? null : categories}
        error={error}
        onCreate={handleCreateCategory}
        onDelete={(item) => setPendingDelete({ ...item, kind: "category" })}
        creating={creatingCategory}
        deletingId={deletingCategoryId}
        withImage
        onUpdateImage={handleUpdateCategoryImage}
        updatingImageId={updatingCategoryImageId}
        areas={areas}
        areasReady={!areasLoading && areas !== null}
        onMoveArea={handleMoveCategoryArea}
        movingId={movingCategoryId}
        recentlyMovedId={recentlyMovedCategoryId}
      />
      <EntitySection
        label="Sub-categories"
        itemLabel="sub-category"
        description="Optional finer split within a category, such as Sneakers → High-tops."
        items={subCategories}
        error={error}
        onCreate={handleCreateSubCategory}
        onDelete={(item) => setPendingDelete({ ...item, kind: "sub-category" })}
        creating={creatingSubCategory}
        deletingId={deletingSubCategoryId}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={`Delete this ${pendingDelete?.kind || "item"}?`}
        message={
          pendingDelete?.title && pendingDelete.kind === "category"
            ? `"${pendingDelete.title}" will be removed. Products assigned only to it will remain visible in the same marketplace area(s), without a category. Products with other categories keep those assignments.`
            : pendingDelete?.title
              ? `"${pendingDelete.title}" will be removed. Products already filed under it stay in your store, but lose this ${pendingDelete.kind}.`
              : "This will be removed from your store."
        }
        confirmLabel="Delete"
        busy={deletingCategoryId !== null || deletingSubCategoryId !== null}
        onConfirm={
          pendingDelete?.kind === "category"
            ? handleDeleteCategory
            : handleDeleteSubCategory
        }
        onClose={() => setPendingDelete(null)}
      />
    </>
  );
};

export default CategoriesManager;
