// @ts-nocheck
import React, { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Alert, Button } from "@mui/material";
import { fetchMyCategories, fetchMySubCategories } from "../../api/storeApi";
import { fetchMyStoreProfile } from "../../api/storeProfileApi";
import { useStoreSession } from "./StoreSessionContext";
import { EntitySection } from "./CategoryEntitySection";
import useCategoryManagerActions from "./useCategoryManagerActions";
import useSubCategoryManagerActions from "./useSubCategoryManagerActions";
import CategoryDeleteDialog from "./CategoryDeleteDialog";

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
  const {
    handleCreateCategory,
    handleUpdateCategoryImage,
    handleMoveCategoryArea,
    handleDeleteCategory,
    retryAreas,
  } = useCategoryManagerActions({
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
  });
  const { handleCreateSubCategory, handleDeleteSubCategory } =
    useSubCategoryManagerActions({
      pendingDelete,
      setPendingDelete,
      setSubCategories,
      setError,
      loadSubCategories,
      setCreatingSubCategory,
      setDeletingSubCategoryId,
    });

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

      <CategoryDeleteDialog
        pendingDelete={pendingDelete}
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
