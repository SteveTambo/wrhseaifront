// @ts-nocheck
import { cloudinaryUrl } from "../../lib/cloudinaryImage";
import CategoryOutlinedIcon from "@mui/icons-material/CategoryOutlined";
import AddCircleOutlineIcon from "@mui/icons-material/AddCircleOutline";
import React, { useEffect, useState } from "react";
import { useOutletContext } from "react-router-dom";
import { Alert, Button, CircularProgress, TextField } from "@mui/material";
import ImageOutlinedIcon from "@mui/icons-material/ImageOutlined";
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
import ImageField from "../../components/ImageField/ImageField";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";
import { groupByArea } from "../../lib/groupByArea";
import { queryClient } from "../../lib/queryClient";

// Edits an existing category's image. Draft is local until Save.
function CategoryImageEditor({ category, onSave, onCancel, saving }) {
  const [img, setImg] = useState(category.img || "");

  return (
    <div className="storeSetupImageEditor">
      <span className="storeSetupImageEditorLabel">
        Image for "{category.title}"
      </span>
      <ImageField value={img} onChange={setImg} folder="wrhse-categories" />
      <div className="storeSetupImageEditorActions">
        <Button variant="text" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={() => onSave(img)}
          disabled={saving}
        >
          {saving ? (
            <CircularProgress size={18} color="inherit" />
          ) : (
            "Save image"
          )}
        </Button>
      </div>
    </div>
  );
}

// Simple CRUD for categories and sub-categories. `areas` (categories only)
// enables grouping by area (lib/groupByArea.js) and area pickers.
function EntitySection({
  label,
  itemLabel,
  description,
  items,
  error,
  onCreate,
  onDelete,
  creating,
  deletingId,
  withImage,
  onUpdateImage,
  updatingImageId,
  areas,
  areasReady,
  onMoveArea,
  movingId,
  recentlyMovedId,
}) {
  const [title, setTitle] = useState("");
  const [img, setImg] = useState("");
  const [editingImageId, setEditingImageId] = useState(null);
  const [newAreaId, setNewAreaId] = useState(null);
  // Same key for every retry of this entry; replaced only after a successful
  // create (see wrhseapi's lib/idempotentCreate.js).
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    crypto.randomUUID(),
  );

  // Anchor for the header's jump link, one per list on the page.
  const composerId = itemLabel.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const areaList = areas || [];
  const knownAreaIds = new Set(areaList.map((a) => a.id));
  const pickArea = areaList.length > 1;
  // The picker's choice, or the first area until the merchant makes one.
  const chosenAreaId = knownAreaIds.has(newAreaId)
    ? newAreaId
    : areaList[0]?.id;
  const groups = areas && items ? groupByArea(items, areas) : null;

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    try {
      await onCreate(
        {
          title: title.trim(),
          ...(withImage && img.trim() ? { img: img.trim() } : {}),
          ...(areaList.length ? { areaId: chosenAreaId } : {}),
        },
        idempotencyKey,
      );
    } catch {
      // Keep the typed values and key so the next click retries this entry.
      // The parent's Alert shows the error.
      return;
    }
    setTitle("");
    setImg("");
    setIdempotencyKey(crypto.randomUUID());
  };

  const handleImageSave = async (id, newImg) => {
    try {
      await onUpdateImage(id, newImg);
    } catch {
      // Keep the editor and draft open on failure.
      return;
    }
    setEditingImageId(null);
  };

  const renderItem = (item) => (
    <li
      key={item.id}
      className={
        recentlyMovedId === item.id ? "storeSetupListItem--moved" : undefined
      }
      aria-busy={movingId === item.id}
    >
      <div className="storeSetupListItemRow">
        <div className="storeSetupListItemMain">
          {withImage &&
            (item.img ? (
              <img
                src={cloudinaryUrl(item.img, 160)}
                alt=""
                className="storeSetupListItemThumb"
                loading="lazy"
              />
            ) : (
              <span className="storeSetupListItemThumb storeSetupListItemThumb--empty">
                <ImageOutlinedIcon fontSize="inherit" />
              </span>
            ))}
          <span>{item.title}</span>
        </div>
        <div className="storeSetupRowActions">
          {/* Only when there's somewhere to move it. */}
          {areaList.length > 0 &&
            (pickArea || !knownAreaIds.has(item.areaId)) && (
              <>
                <TextField
                  select
                  size="small"
                  className="storeSetupAreaSelect"
                  SelectProps={{ native: true }}
                  inputProps={{ "aria-label": `Area for "${item.title}"` }}
                  value={knownAreaIds.has(item.areaId) ? item.areaId : ""}
                  onChange={(e) => onMoveArea(item.id, Number(e.target.value))}
                  disabled={movingId === item.id}
                >
                  {!knownAreaIds.has(item.areaId) && (
                    <option value="" disabled>
                      Choose an area
                    </option>
                  )}
                  {areaList.map((area) => (
                    <option key={area.id} value={area.id}>
                      {area.name}
                    </option>
                  ))}
                </TextField>
                {movingId === item.id && (
                  <span className="storeSetupAreaSaving" role="status">
                    <CircularProgress size={16} aria-label="Saving area" />
                    <span>Saving area...</span>
                  </span>
                )}
              </>
            )}
          {withImage && (
            <button
              type="button"
              className="storeSetupEditImageBtn"
              onClick={() =>
                setEditingImageId(editingImageId === item.id ? null : item.id)
              }
            >
              {editingImageId === item.id ? "Close" : "Edit image"}
            </button>
          )}
          <button
            type="button"
            className="storeSetupDeleteBtn"
            onClick={() => onDelete(item)}
            disabled={deletingId === item.id}
          >
            {deletingId === item.id ? "Deleting…" : "Delete"}
          </button>
        </div>
      </div>

      {withImage && editingImageId === item.id && (
        <CategoryImageEditor
          category={item}
          saving={updatingImageId === item.id}
          onSave={(newImg) => handleImageSave(item.id, newImg)}
          onCancel={() => setEditingImageId(null)}
        />
      )}
    </li>
  );

  return (
    <div className="storeSetupPanel storeSetupEntityPanel storeCategoryEditor">
      <div className="storeSetupPanelHeader">
        <div>
          <span className="storeEditorGraphic" aria-hidden="true">
            <CategoryOutlinedIcon />
          </span>
          <span className="storeCategoryEyebrow">Store organization</span>
          <h2>{label}</h2>
          {description && (
            <p className="storeSetupPanelDescription">{description}</p>
          )}
        </div>
        {items !== null && (
          <div className="storeCategoryHeaderMeta">
            <span className="storeCategoryCount">
              {items.length}{" "}
              {items.length === 1 ? itemLabel : label.toLowerCase()}
            </span>
            {/* On a phone the form sits below the whole list; this jumps to it. */}
            <a className="storeCategoryJump" href={`#add-${composerId}`}>
              Add {itemLabel}
            </a>
          </div>
        )}
      </div>

      <div className="storeCategoryLayout">
        <div className="storeCategoryCollection">
          {items === null ? (
            // Don't spin forever if the first load failed.
            !error && <CircularProgress size={28} />
          ) : groups ? (
            groups.map((group) => (
              <div className="storeSetupAreaGroup" key={group.key}>
                <h3 className="storeSetupAreaGroupHeading">
                  <span>{group.label}</span>
                  <span className="storeCategoryGroupCount" aria-hidden="true">
                    {group.items.length}
                  </span>
                </h3>
                {/* Unfiled categories show in every area, or none if the store left
                that area. Either way they should be filed. */}
                {group.unfiled && (
                  <p className="storeSetupPanelDescription">
                    Move these into one of your store's areas so they show on
                    the right area page.
                  </p>
                )}
                {group.items.length === 0 ? (
                  <div className="storeCategoryEmpty">
                    <ImageOutlinedIcon aria-hidden="true" />
                    <h3>No {label.toLowerCase()} yet</h3>
                    <p>
                      Add your first {itemLabel} to help buyers find what they
                      need.
                    </p>
                  </div>
                ) : (
                  <ul className="storeSetupList">
                    {group.items.map(renderItem)}
                  </ul>
                )}
              </div>
            ))
          ) : items.length === 0 ? (
            <div className="storeCategoryEmpty">
              <ImageOutlinedIcon aria-hidden="true" />
              <h3>No {label.toLowerCase()} yet</h3>
              <p>
                Add your first {itemLabel} to help buyers find what they need.
              </p>
            </div>
          ) : (
            <ul className="storeSetupList">{items.map(renderItem)}</ul>
          )}
        </div>
        <div className="storeCategoryComposer" id={`add-${composerId}`}>
          <div className="storeCategoryComposerHeading">
            <span className="storeEditorGraphic" aria-hidden="true">
              <AddCircleOutlineIcon />
            </span>
            <span className="storeCategoryEyebrow">Build your collection</span>
            <h3>Add a {itemLabel}</h3>
            <p>
              {withImage
                ? "A clear title and image help buyers explore your store."
                : "Use a specific title to make browsing easier."}
            </p>
          </div>
          <form onSubmit={handleAdd} className="storeSetupInlineForm">
            <TextField
              size="small"
              label={`New ${itemLabel} title`}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            {withImage && (
              <TextField
                size="small"
                label="Image URL (optional)"
                value={img}
                onChange={(e) => setImg(e.target.value)}
              />
            )}
            {pickArea && (
              <TextField
                select
                size="small"
                id={`new-${itemLabel}-area`}
                label="Area"
                className="storeSetupAreaSelect"
                SelectProps={{ native: true }}
                InputLabelProps={{ shrink: true }}
                value={chosenAreaId}
                onChange={(e) => setNewAreaId(Number(e.target.value))}
              >
                {areaList.map((area) => (
                  <option key={area.id} value={area.id}>
                    {area.name}
                  </option>
                ))}
              </TextField>
            )}
            <Button
              type="submit"
              variant="contained"
              disabled={creating || !title.trim() || (withImage && !areasReady)}
            >
              {creating ? (
                <CircularProgress size={20} color="inherit" />
              ) : (
                "Add"
              )}
            </Button>
          </form>
        </div>
      </div>
    </div>
  );
}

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
