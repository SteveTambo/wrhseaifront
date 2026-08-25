import React, { useEffect, useState } from "react";
import { Alert, Button, CircularProgress, TextField } from "@mui/material";
import {
  fetchMyCategories,
  createCategory,
  deleteCategory,
  fetchMySubCategories,
  createSubCategory,
  deleteSubCategory,
} from "../../api/storeApi";
import { useStoreSession } from "./StoreSessionContext";

// Simple flat CRUD — categories/sub-categories are just a title each (plus
// an optional image on categories), nothing as involved as the product
// form. Kept on one page since a merchant sets these up once, rarely
// revisits them, and the product form needs both lists to exist before it's
// useful anyway.
function EntitySection({ label, items, onCreate, onDelete, creating, deletingId, withImage }) {
  const [title, setTitle] = useState("");
  const [img, setImg] = useState("");

  const handleAdd = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    await onCreate({ title: title.trim(), ...(withImage && img.trim() ? { img: img.trim() } : {}) });
    setTitle("");
    setImg("");
  };

  return (
    <div className="storeSetupPanel">
      <h2>{label}</h2>

      {items === null ? (
        <CircularProgress size={28} />
      ) : items.length === 0 ? (
        <p className="storeSetupEmpty">None yet.</p>
      ) : (
        <ul className="storeSetupList">
          {items.map((item) => (
            <li key={item.id}>
              <span>{item.title}</span>
              <button
                type="button"
                onClick={() => onDelete(item.id)}
                disabled={deletingId === item.id}
              >
                {deletingId === item.id ? "Deleting…" : "Delete"}
              </button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={handleAdd} className="storeSetupInlineForm">
        <TextField
          size="small"
          label={`New ${label.toLowerCase().replace(/s$/, "")} title`}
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
        <Button type="submit" variant="outlined" disabled={creating || !title.trim()}>
          {creating ? <CircularProgress size={20} /> : "Add"}
        </Button>
      </form>
    </div>
  );
}

const CategoriesManager = () => {
  const { tenantApiKey, tenantSlug } = useStoreSession();

  const [categories, setCategories] = useState(null);
  const [subCategories, setSubCategories] = useState(null);
  const [error, setError] = useState(null);
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [creatingSubCategory, setCreatingSubCategory] = useState(false);
  const [deletingCategoryId, setDeletingCategoryId] = useState(null);
  const [deletingSubCategoryId, setDeletingSubCategoryId] = useState(null);

  const loadCategories = () => fetchMyCategories(tenantSlug).then(setCategories);
  const loadSubCategories = () => fetchMySubCategories(tenantSlug).then(setSubCategories);

  useEffect(() => {
    Promise.all([loadCategories(), loadSubCategories()]).catch((err) =>
      setError(err.message || "Could not load categories."),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tenantSlug]);

  const handleCreateCategory = async (fields) => {
    setCreatingCategory(true);
    setError(null);
    try {
      await createCategory(tenantApiKey, fields);
      await loadCategories();
    } catch (err) {
      const raw = err?.response?.data?.error ?? err?.message ?? null;
      setError(typeof raw === "string" ? raw : raw?.message || "Could not add that category.");
    } finally {
      setCreatingCategory(false);
    }
  };

  const handleDeleteCategory = async (id) => {
    if (!window.confirm("Delete this category?")) return;
    setDeletingCategoryId(id);
    try {
      await deleteCategory(tenantApiKey, id);
      setCategories((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      const raw = err?.response?.data?.error ?? err?.message ?? null;
      setError(typeof raw === "string" ? raw : raw?.message || "Could not delete that category.");
    } finally {
      setDeletingCategoryId(null);
    }
  };

  const handleCreateSubCategory = async (fields) => {
    setCreatingSubCategory(true);
    setError(null);
    try {
      await createSubCategory(tenantApiKey, fields);
      await loadSubCategories();
    } catch (err) {
      const raw = err?.response?.data?.error ?? err?.message ?? null;
      setError(typeof raw === "string" ? raw : raw?.message || "Could not add that sub-category.");
    } finally {
      setCreatingSubCategory(false);
    }
  };

  const handleDeleteSubCategory = async (id) => {
    if (!window.confirm("Delete this sub-category?")) return;
    setDeletingSubCategoryId(id);
    try {
      await deleteSubCategory(tenantApiKey, id);
      setSubCategories((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      const raw = err?.response?.data?.error ?? err?.message ?? null;
      setError(typeof raw === "string" ? raw : raw?.message || "Could not delete that sub-category.");
    } finally {
      setDeletingSubCategoryId(null);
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
        items={categories}
        onCreate={handleCreateCategory}
        onDelete={handleDeleteCategory}
        creating={creatingCategory}
        deletingId={deletingCategoryId}
        withImage
      />
      <EntitySection
        label="Sub-categories"
        items={subCategories}
        onCreate={handleCreateSubCategory}
        onDelete={handleDeleteSubCategory}
        creating={creatingSubCategory}
        deletingId={deletingSubCategoryId}
      />
    </>
  );
};

export default CategoriesManager;
