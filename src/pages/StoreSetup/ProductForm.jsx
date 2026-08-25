import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Alert,
  Button,
  Checkbox,
  CircularProgress,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Select,
  TextField,
} from "@mui/material";
import {
  createProduct,
  updateProduct,
  fetchMyCategories,
  fetchMySubCategories,
  fetchProduct,
} from "../../api/storeApi";
import { useStoreSession } from "./StoreSessionContext";
import UploadWidget from "../../components/UploadWidget/UploadWidget";

const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

const emptyForm = {
  title: "",
  description: "",
  price: "",
  quantity: "",
  type: "normal",
  vendor: "",
  isNew: false,
  isConsignment: false,
  supplierWallet: "",
  categoryIds: [],
  subCategoryIds: [],
};

const ProductForm = () => {
  const { tenantApiKey, tenantSlug } = useStoreSession();
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditMode = Boolean(id);

  const [form, setForm] = useState(emptyForm);
  const [images, setImages] = useState([]); // [img, img2] — Cloudinary secure_urls
  const [categories, setCategories] = useState([]);
  const [subCategories, setSubCategories] = useState([]);
  const [loading, setLoading] = useState(isEditMode);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    Promise.all([fetchMyCategories(tenantSlug), fetchMySubCategories(tenantSlug)])
      .then(([cats, subs]) => {
        setCategories(cats);
        setSubCategories(subs);
      })
      .catch((err) => setError(err.message || "Could not load categories."));
  }, [tenantSlug]);

  useEffect(() => {
    if (!isEditMode) return;
    fetchProduct(id)
      .then((product) => {
        if (product.tenantSlug !== tenantSlug) {
          setError("You can only edit your own products.");
          return;
        }
        setForm({
          title: product.title || "",
          description: product.description || "",
          price: product.price ?? "",
          quantity: product.quantity ?? "",
          type: product.type || "normal",
          vendor: product.vendor || "",
          isNew: !!product.isNew,
          isConsignment: !!product.isConsignment,
          supplierWallet: product.supplierWallet || "",
          categoryIds: (product.categories || []).map((c) => c.id),
          subCategoryIds: (product.sub_categories || []).map((s) => s.id),
        });
        setImages([product.img, product.img2].filter(Boolean));
      })
      .catch((err) => setError(err.message || "Could not load this product."))
      .finally(() => setLoading(false));
  }, [id, isEditMode, tenantSlug]);

  const setField = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  const setChecked = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.checked }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);

    const fields = {
      title: form.title,
      description: form.description,
      price: form.price === "" ? null : Number(form.price),
      quantity: form.quantity === "" ? null : parseInt(form.quantity, 10),
      type: form.type,
      vendor: form.vendor,
      isNew: form.isNew,
      isConsignment: form.isConsignment,
      supplierWallet: form.isConsignment ? form.supplierWallet : null,
      img: images[0] || null,
      img2: images[1] || null,
      categories: form.categoryIds,
      sub_categories: form.subCategoryIds,
    };

    try {
      if (isEditMode) {
        await updateProduct(tenantApiKey, id, fields);
      } else {
        await createProduct(tenantApiKey, fields);
      }
      navigate("/account/store/products");
    } catch (err) {
      const raw = err?.response?.data?.error ?? err?.message ?? null;
      setError(
        typeof raw === "string"
          ? raw
          : raw?.message || `Could not ${isEditMode ? "update" : "create"} this product.`,
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <CircularProgress size={28} />;
  }

  return (
    <div className="storeSetupPanel">
      <h2>{isEditMode ? "Edit product" : "Add product"}</h2>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {!UPLOAD_PRESET && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Image upload isn't configured yet (VITE_CLOUDINARY_UPLOAD_PRESET is
          missing) — you can still save a product without photos and add them
          later.
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="storeSetupForm">
        <TextField
          fullWidth
          margin="normal"
          label="Title"
          value={form.title}
          onChange={setField("title")}
          required
        />
        <TextField
          fullWidth
          margin="normal"
          label="Description"
          value={form.description}
          onChange={setField("description")}
          multiline
          minRows={3}
        />
        <TextField
          fullWidth
          margin="normal"
          label="Price (USDC)"
          type="number"
          inputProps={{ min: 0, step: "0.01" }}
          value={form.price}
          onChange={setField("price")}
          required
        />
        <TextField
          fullWidth
          margin="normal"
          label="Quantity in stock"
          type="number"
          inputProps={{ min: 0 }}
          value={form.quantity}
          onChange={setField("quantity")}
        />
        <TextField
          fullWidth
          margin="normal"
          label="Vendor / brand"
          value={form.vendor}
          onChange={setField("vendor")}
        />

        <FormControl fullWidth margin="normal">
          <InputLabel id="type-label">Listing type</InputLabel>
          <Select labelId="type-label" label="Listing type" value={form.type} onChange={setField("type")}>
            <MenuItem value="normal">Normal</MenuItem>
            <MenuItem value="featured">Featured</MenuItem>
            <MenuItem value="trending">Trending</MenuItem>
          </Select>
        </FormControl>

        {categories.length > 0 && (
          <FormControl fullWidth margin="normal">
            <InputLabel id="categories-label">Categories</InputLabel>
            <Select
              labelId="categories-label"
              label="Categories"
              multiple
              value={form.categoryIds}
              onChange={setField("categoryIds")}
              renderValue={(selected) =>
                categories.filter((c) => selected.includes(c.id)).map((c) => c.title).join(", ")
              }
            >
              {categories.map((c) => (
                <MenuItem key={c.id} value={c.id}>
                  {c.title}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        )}

        {subCategories.length > 0 && (
          <FormControl fullWidth margin="normal">
            <InputLabel id="sub-categories-label">Sub-categories</InputLabel>
            <Select
              labelId="sub-categories-label"
              label="Sub-categories"
              multiple
              value={form.subCategoryIds}
              onChange={setField("subCategoryIds")}
              renderValue={(selected) =>
                subCategories.filter((s) => selected.includes(s.id)).map((s) => s.title).join(", ")
              }
            >
              {subCategories.map((s) => (
                <MenuItem key={s.id} value={s.id}>
                  {s.title}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        )}

        <FormControlLabel
          control={<Checkbox checked={form.isNew} onChange={setChecked("isNew")} />}
          label="Mark as new"
        />
        <FormControlLabel
          control={<Checkbox checked={form.isConsignment} onChange={setChecked("isConsignment")} />}
          label="Consignment item (sold on behalf of a supplier)"
        />
        {form.isConsignment && (
          <TextField
            fullWidth
            margin="normal"
            label="Supplier wallet address"
            value={form.supplierWallet}
            onChange={setField("supplierWallet")}
            required
            helperText="Must be different from your own treasury wallet and every other settlement wallet."
          />
        )}

        <div className="storeSetupImages">
          <span className="storeSetupImagesLabel">Photos (up to 2)</span>
          <div className="storeSetupImagesPreview">
            {images.map((src, i) => (
              <div className="storeSetupImageThumb" key={i}>
                <img src={src} alt="" />
                <button
                  type="button"
                  onClick={() => setImages((prev) => prev.filter((_, idx) => idx !== i))}
                  aria-label="Remove image"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          {UPLOAD_PRESET && images.length < 2 && (
            <UploadWidget
              uwConfig={{
                multiple: false,
                cloudName: CLOUD_NAME,
                uploadPreset: UPLOAD_PRESET,
                folder: "wrhse-products",
                clientAllowedFormats: ["image"],
              }}
              setState={setImages}
            />
          )}
        </div>

        <Button type="submit" variant="contained" sx={{ mt: 3 }} disabled={saving}>
          {saving ? <CircularProgress size={22} /> : isEditMode ? "Save changes" : "Add product"}
        </Button>
      </form>
    </div>
  );
};

export default ProductForm;
