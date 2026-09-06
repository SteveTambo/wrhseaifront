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
import { useStoreSession } from "./StoreSessionContext";
import ImageField from "../../components/ImageField/ImageField";
import ConfirmDialog from "../../components/ConfirmDialog/ConfirmDialog";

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
      <ImageField
        value={img}
        onChange={setImg}
        folder="wrhse-categories"
      />
      <div className="storeSetupImageEditorActions">
        <Button variant="text" onClick={onCancel} disabled={saving}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={() => onSave(img)}
          disabled={saving}
        >
          {saving ? <CircularProgress size={18} color="inherit" /> : "Save image"}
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
function EntitySection({
  label,
  itemLabel,
  description,
  items,
  onCreate,
  onDelete,
  creating,
  deletingId,
  withImage,
  onUpdateImage,
  updatingImageId,
}) {
  const [title, setTitle] = useState("");
  const [img, setImg] = useState("");
  const [editingImageId, setEditingImageId] = useState(null);
  // Reused across every retry of the SAME entry (a failed submit leaves
  // title/img filled in, so a follow-up click is a retry, not a new
  // entry) — see wrhseapi's lib/idempotentCreate.js. Only re-minted after
  // a successful create, for the NEXT entry.
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onCreate(
      { title: title.trim(), ...(withImage && img.trim() ? { img: img.trim() } : {}) },
      idempotencyKey,
    );
    setTitle("");
    setImg("");
    setIdempotencyKey(crypto.randomUUID());
  };

  const handleImageSave = async (id, newImg) => {
    await onUpdateImage(id, newImg);
    setEditingImageId(null);
  };

  return (
    <div className="storeSetupPanel">
      <div className="storeSetupPanelHeader">
        <div>
          <h2>{label}</h2>
          {description && <p className="storeSetupPanelDescription">{description}</p>}
        </div>
      </div>

      {items === null ? (
        <CircularProgress size={28} />
      ) : items.length === 0 ? (
        <p className="storeSetupEmpty">None yet.</p>
      ) : (
        <ul className="storeSetupList">
          {items.map((item) => (
            <li key={item.id}>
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
          ))}
        </ul>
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
        <Button type="submit" variant="contained" disabled={creating || !title.trim()}>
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
  const [error, setError] = useState(null);
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [creatingSubCategory, setCreatingSubCategory] = useState(false);
  const [deletingCategoryId, setDeletingCategoryId] = useState(null);
  const [deletingSubCategoryId, setDeletingSubCategoryId] = useState(null);
  const [updatingCategoryImageId, setUpdatingCategoryImageId] = useState(null);
  // One dialog serves both sections; `kind` says which list the pending row
  // came from, and so which delete the confirm button should run.
  const [pendingDelete, setPendingDelete] = useState(null);

  const loadCategories = () => fetchMyCategories(tenantSlug).then(setCategories);
  const loadSubCategories = () => fetchMySubCategories(tenantSlug).then(setSubCategories);

  useEffect(() => {
    Promise.all([loadCategories(), loadSubCategories()]).catch((err) =>
      setError(err.message || "Could not load categories."),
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
      await loadCategories();
    } catch (err) {
      setError(err?.response?.data?.message || "Could not add that category.");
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
      setCategories((prev) => prev.map((c) => (c.id === id ? { ...c, img: updated.img } : c)));
    } catch (err) {
      setError(err?.response?.data?.message || "Could not update that category's image.");
    } finally {
      setUpdatingCategoryImageId(null);
    }
  };

  const handleDeleteCategory = async () => {
    if (pendingDelete?.kind !== "category") return;
    const { id } = pendingDelete;
    setDeletingCategoryId(id);
    try {
      await deleteCategory(id);
      setCategories((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      setError(err?.response?.data?.message || "Could not delete that category.");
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
      await loadSubCategories();
    } catch (err) {
      setError(err?.response?.data?.message || "Could not add that sub-category.");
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
      setSubCategories((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setError(err?.response?.data?.message || "Could not delete that sub-category.");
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
        description="How buyers browse your store — Sneakers, Hats, and so on."
        items={categories}
        onCreate={handleCreateCategory}
        onDelete={(item) => setPendingDelete({ ...item, kind: "category" })}
        creating={creatingCategory}
        deletingId={deletingCategoryId}
        withImage
        onUpdateImage={handleUpdateCategoryImage}
        updatingImageId={updatingCategoryImageId}
      />
      <EntitySection
        label="Sub-categories"
        itemLabel="sub-category"
        description="Optional finer split within a category — e.g. Sneakers → High-tops."
        items={subCategories}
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
          pendingDelete?.kind === "category" ? handleDeleteCategory : handleDeleteSubCategory
        }
        onClose={() => setPendingDelete(null)}
      />
    </>
  );
};

export default CategoriesManager;
