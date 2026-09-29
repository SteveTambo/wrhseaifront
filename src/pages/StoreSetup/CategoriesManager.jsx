// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React, { useEffect, useState } from "react";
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

// Inline editor for an existing category's image — the create-time form
// below only takes a plain pasted URL, with no way back into a category
// once it exists. Opened per-row by the "Edit image" button; draft state
// is local (not written until Save) so Cancel can discard it for free.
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

// Simple flat CRUD — categories/sub-categories are just a title each (plus
// an optional image on categories), nothing as involved as the product
// form. Kept on one page since a merchant sets these up once, rarely
// revisits them, and the product form needs both lists to exist before it's
// useful anyway.
//
// `areas` (categories only) turns on filing by area: grouped headings (see
// lib/groupByArea.js), an area picker on the add form, and a per-row picker
// to move one.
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
  onMoveArea,
  movingId,
  recentlyMovedId,
}) {
  const [title, setTitle] = useState("");
  const [img, setImg] = useState("");
  const [editingImageId, setEditingImageId] = useState(null);
  const [newAreaId, setNewAreaId] = useState(null);
  // Reused across every retry of the SAME entry (a failed submit leaves
  // title/img filled in, so a follow-up click is a retry, not a new
  // entry) — see wrhseapi's lib/idempotentCreate.js. Only re-minted after
  // a successful create, for the NEXT entry.
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    crypto.randomUUID(),
  );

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
      // Left as-is on failure: the typed title/img survive so a retry
      // reuses them, and idempotencyKey is only re-minted below on
      // success — a follow-up click after a failure has to be a retry of
      // THIS attempt, or the point of sending the same key at all is
      // lost (see this component's own comment on idempotencyKey above).
      // The error itself is already shown via the parent's Alert.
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
      // Editor stays open with the merchant's draft intact on failure —
      // closing it here discarded the edit even though nothing had
      // actually been saved (the error is shown via the parent's Alert).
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
              <img src={item.img} alt="" className="storeSetupListItemThumb" />
            ) : (
              <span className="storeSetupListItemThumb storeSetupListItemThumb--empty">
                <ImageOutlinedIcon fontSize="inherit" />
              </span>
            ))}
          <span>{item.title}</span>
        </div>
        <div className="storeSetupRowActions">
          {/* Moving only means something with somewhere to move to: a
              second area, or an unfiled category that needs a home. */}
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
    <div className="storeSetupPanel storeSetupEntityPanel">
      <div className="storeSetupPanelHeader">
        <div>
          <h2>{label}</h2>
          {description && (
            <p className="storeSetupPanelDescription">{description}</p>
          )}
        </div>
      </div>

      {items === null ? (
        // A failed initial load previously left this spinning forever —
        // items never leaves null once the fetch rejects, and nothing
        // ever retried it. Guarded the same way OrdersList/TicketsList
        // already guard their own equivalent spinners.
        !error && <CircularProgress size={28} />
      ) : groups ? (
        groups.map((group) => (
          <div className="storeSetupAreaGroup" key={group.key}>
            <h3 className="storeSetupAreaGroupHeading">{group.label}</h3>
            {/* No area shows in all of the store's areas; an area the store
                has left shows in none. Either way it's worth filing. */}
            {group.unfiled && (
              <p className="storeSetupPanelDescription">
                Move these into one of your store's areas so they show on the
                right area page.
              </p>
            )}
            {group.items.length === 0 ? (
              <p className="storeSetupEmpty">None yet.</p>
            ) : (
              <ul className="storeSetupList">{group.items.map(renderItem)}</ul>
            )}
          </div>
        ))
      ) : items.length === 0 ? (
        <p className="storeSetupEmpty">None yet.</p>
      ) : (
        <ul className="storeSetupList">{items.map(renderItem)}</ul>
      )}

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
          disabled={creating || !title.trim()}
        >
          {creating ? <CircularProgress size={20} color="inherit" /> : "Add"}
        </Button>
      </form>
    </div>
  );
}

// onCategoriesChange (optional) fires with the current categories array
// whenever it changes — lets a parent (the onboarding wizard) track "has
// this tenant added at least one category yet" without a second fetch.
const CategoriesManager = ({ onCategoriesChange }) => {
  const { tenantSlug } = useStoreSession();

  const [categories, setCategories] = useState(null);
  const [subCategories, setSubCategories] = useState(null);
  // The store's own areas, which its categories are filed under. [] when
  // it has no profile yet (or it couldn't be loaded): filing is then off
  // and the API decides, rather than the list never appearing.
  const [areas, setAreas] = useState(null);
  const [error, setError] = useState(null);
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [creatingSubCategory, setCreatingSubCategory] = useState(false);
  const [deletingCategoryId, setDeletingCategoryId] = useState(null);
  const [deletingSubCategoryId, setDeletingSubCategoryId] = useState(null);
  const [updatingCategoryImageId, setUpdatingCategoryImageId] = useState(null);
  const [movingCategoryId, setMovingCategoryId] = useState(null);
  const [recentlyMovedCategoryId, setRecentlyMovedCategoryId] = useState(null);
  // One dialog serves both sections; `kind` says which list the pending row
  // came from, and so which delete the confirm button should run.
  const [pendingDelete, setPendingDelete] = useState(null);

  const loadCategories = () =>
    fetchMyCategories(tenantSlug).then(setCategories);
  const loadSubCategories = () =>
    fetchMySubCategories(tenantSlug).then(setSubCategories);
  const loadAreas = () =>
    fetchMyStoreProfile()
      // `area` alone is an API still on single-area stores (mid-deploy).
      .then((store) =>
        setAreas(store?.areas ?? (store?.area ? [store.area] : [])),
      )
      .catch(() => setAreas([]));

  useEffect(() => {
    Promise.all([loadCategories(), loadSubCategories(), loadAreas()]).catch(
      (err) => setError(err.message || "Could not load categories."),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
      // Rethrown so EntitySection's handleAdd knows the create actually
      // failed — it was swallowing this and clearing the merchant's
      // typed title (and re-minting the idempotency key) as if every
      // attempt had succeeded.
      throw err;
    } finally {
      setCreatingCategory(false);
    }
  };

  // img is always sent as a string ("" to clear) — the backend field is
  // nullable but its zod schema (categorySchema) validates a plain
  // optional string, not string|null.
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
      // Rethrown so EntitySection's handleImageSave knows the save
      // failed — it was swallowing this and closing the inline editor
      // as if it had saved, discarding the merchant's edit.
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
      // Closed either way — the error renders in the Alert above, which an
      // open dialog would sit on top of.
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
      <EntitySection
        label="Categories"
        itemLabel="category"
        description="How buyers browse your store, such as Sneakers and Hats. Each shows on the area page it's filed under."
        // Held back until the areas arrive too, so the list doesn't redraw
        // under headings a moment after appearing without them.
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
          pendingDelete?.title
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
