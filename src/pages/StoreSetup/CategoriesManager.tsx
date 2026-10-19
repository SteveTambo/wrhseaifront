import { useEffect, useState } from "react";
import i18n from "../../i18n";
import "../../i18n/lazy";
import { useOutletContext } from "react-router-dom";
import { fetchMyCategories, fetchMySubCategories } from "../../api/storeApi";
import type {
  MerchantCategory,
  MerchantSubCategory,
} from "../../api/storeCatalogSchemas";
import {
  fetchMyStoreProfile,
  type StoreProfile,
} from "../../api/storeProfileApi";
import { asApiError } from "../../lib/apiErrorMessage";
import { useStoreSession } from "./StoreSessionContext";
import useCategoryManagerActions from "./useCategoryManagerActions";
import useSubCategoryManagerActions from "./useSubCategoryManagerActions";
import CategoriesManagerView, {
  type PendingDelete,
  type StoreArea,
} from "./CategoriesManagerView";

type Identifier = string | number;
type OutletContext = { onCategoriesChange?: (categories: unknown[]) => void };

function storeAreas(profile: StoreProfile | null): StoreArea[] {
  const areas = profile?.areas ?? (profile?.area ? [profile.area] : []);
  return areas.flatMap((area) => {
    if (typeof area.id !== "string" && typeof area.id !== "number") return [];
    return [{ id: area.id, name: area.name || area.slug || "Store area" }];
  });
}

// onCategoriesChange lets the setup wizard track whether any category
// exists without fetching again.
const CategoriesManager = ({
  onCategoriesChange: wizardCategoriesChanged,
}: {
  onCategoriesChange?: (categories: unknown[]) => void;
}) => {
  const { tenantSlug } = useStoreSession();
  const outletContext = useOutletContext<OutletContext | undefined>() ?? {};
  const onCategoriesChange =
    wizardCategoriesChanged || outletContext.onCategoriesChange;

  const [categories, setCategories] = useState<MerchantCategory[] | null>(null);
  const [subCategories, setSubCategories] = useState<
    MerchantSubCategory[] | null
  >(null);
  // [] when there is no profile yet or it failed to load; filing is then off
  // and the API decides.
  const [areas, setAreas] = useState<StoreArea[] | null>(null);
  const [areasLoading, setAreasLoading] = useState(true);
  const [areasError, setAreasError] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [creatingSubCategory, setCreatingSubCategory] = useState(false);
  const [deletingCategoryId, setDeletingCategoryId] =
    useState<Identifier | null>(null);
  const [deletingSubCategoryId, setDeletingSubCategoryId] =
    useState<Identifier | null>(null);
  const [updatingCategoryImageId, setUpdatingCategoryImageId] =
    useState<Identifier | null>(null);
  const [movingCategoryId, setMovingCategoryId] = useState<Identifier | null>(
    null,
  );
  const [recentlyMovedCategoryId, setRecentlyMovedCategoryId] =
    useState<Identifier | null>(null);
  // `kind` says which list the pending delete belongs to.
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(
    null,
  );

  const loadCategories = async () => {
    const loadedCategories = await fetchMyCategories();
    setCategories(loadedCategories);
    return loadedCategories;
  };
  const loadSubCategories = async () => {
    const loadedSubCategories = await fetchMySubCategories();
    setSubCategories(loadedSubCategories);
    return loadedSubCategories;
  };
  const loadAreas = async () => {
    setAreasLoading(true);
    setAreasError("");
    try {
      const profile = await fetchMyStoreProfile();
      const loadedAreas = storeAreas(profile);
      setAreas(loadedAreas);
      return loadedAreas;
    } catch (err) {
      setAreas(null);
      setAreasError(
        asApiError(err).response?.data?.message ||
          "Could not load your store areas.",
      );
      throw err;
    } finally {
      setAreasLoading(false);
    }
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
      (err: unknown) =>
        setError(
          asApiError(err).response?.data?.message ||
            i18n.t("merchant.categoriesManager.couldNotLoadCategories"),
        ),
    );
  }, [tenantSlug]);

  useEffect(() => {
    if (categories !== null) onCategoriesChange?.(categories);
  }, [categories, onCategoriesChange]);

  return (
    <CategoriesManagerView
      categories={categories}
      subCategories={subCategories}
      areas={areas}
      areasLoading={areasLoading}
      areasError={areasError}
      error={error}
      creatingCategory={creatingCategory}
      creatingSubCategory={creatingSubCategory}
      deletingCategoryId={deletingCategoryId}
      deletingSubCategoryId={deletingSubCategoryId}
      updatingCategoryImageId={updatingCategoryImageId}
      movingCategoryId={movingCategoryId}
      recentlyMovedCategoryId={recentlyMovedCategoryId}
      pendingDelete={pendingDelete}
      setPendingDelete={setPendingDelete}
      categoryActions={{
        handleCreateCategory,
        handleUpdateCategoryImage,
        handleMoveCategoryArea,
        handleDeleteCategory,
        retryAreas,
      }}
      subCategoryActions={{ handleCreateSubCategory, handleDeleteSubCategory }}
    />
  );
};

export default CategoriesManager;
