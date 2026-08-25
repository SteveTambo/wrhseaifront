import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Dialog from "@mui/material/Dialog";
import CircularProgress from "@mui/material/CircularProgress";
import {
  createProduct,
  updateProduct,
  fetchMyCategories,
  fetchMySubCategories,
  fetchProduct,
} from "../../api/storeApi";
import { useStoreSession } from "./StoreSessionContext";
import UploadWidget from "../../components/UploadWidget/UploadWidget";
import "./ProductForm.scss";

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

// One-page create/edit form, laid out like Cradle's newPostPage.jsx:
// a scrollable form card on the left, an image side panel on the right.
// Native-input validation (form.reportValidity()) handles every plain
// field; images are checked separately since UploadWidget's state lives
// outside the native form.
const ProductForm = () => {
  const { tenantSlug } = useStoreSession();
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditMode = Boolean(id);

  const [form, setForm] = useState(emptyForm);
  const [images, setImages] = useState([]); // [img, img2] — Cloudinary secure_urls
  const [categories, setCategories] = useState([]);
  const [subCategories, setSubCategories] = useState([]);
  const [isLoadingProduct, setIsLoadingProduct] = useState(isEditMode);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Generated once per mount, reused across every submit attempt on this
  // page load — see wrhseapi's lib/idempotentCreate.js. Only relevant in
  // create mode; updateProduct isn't a create, so it's never sent there.
  const [idempotencyKey] = useState(() => crypto.randomUUID());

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
          categoryIds: (product.categories || []).map((c) => String(c.id)),
          subCategoryIds: (product.subCategories || []).map((s) => String(s.id)),
        });
        setImages([product.img, product.img2].filter(Boolean));
      })
      .catch((err) => setError(err.message || "Could not load this product."))
      .finally(() => setIsLoadingProduct(false));
  }, [id, isEditMode, tenantSlug]);

  const setField = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  const setChecked = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.checked }));

  const toggleId = (field) => (e) => {
    const { value, checked } = e.target;
    setForm((f) => ({
      ...f,
      [field]: checked ? [...f[field], value] : f[field].filter((v) => v !== value),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!e.target.reportValidity()) {
      return;
    }

    setIsSubmitting(true);
    setError("");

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
      categories: form.categoryIds.map(Number),
      subCategories: form.subCategoryIds.map(Number),
    };

    try {
      if (isEditMode) {
        await updateProduct(id, fields);
      } else {
        await createProduct(fields, idempotencyKey);
      }
      navigate("/account/store/products");
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          `Could not ${isEditMode ? "update" : "create"} this product.`,
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isEditMode && isLoadingProduct) {
    return (
      <div className="productFormPage">
        <div className="formContainer">
          <h1>Edit Product</h1>
          <div className="wrapper productSkeleton">
            <div className="skeletonFields">
              {Array.from({ length: 8 }).map((_, i) => (
                <div className="skeletonItem" key={i}>
                  <div className="skeletonLabel" />
                  <div className="skeletonInput" />
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="sideContainer">
          <div className="skeletonImage" />
        </div>
      </div>
    );
  }

  return (
    <div className={`productFormPage ${isSubmitting ? "isSubmitting" : ""}`}>
      <div className="formContainer">
        <h1>{isEditMode ? "Edit Product" : "Add Product"}</h1>

        {!UPLOAD_PRESET && (
          <span className="warning">
            Image upload isn't configured yet (VITE_CLOUDINARY_UPLOAD_PRESET is
            missing) — you can still save a product without photos and add them later.
          </span>
        )}

        <div className="wrapper">
          <form onSubmit={handleSubmit}>
            <div className="item">
              <label htmlFor="title">
                Title <span className="required">*</span>
              </label>
              <input
                id="title"
                type="text"
                placeholder="e.g. Oversized Logo Hoodie"
                value={form.title}
                onChange={setField("title")}
                required
              />
            </div>

            <div className="item">
              <label htmlFor="price">
                Price (USDC) <span className="required">*</span>
              </label>
              <input
                id="price"
                type="number"
                min={0}
                step="0.01"
                value={form.price}
                onChange={setField("price")}
                required
              />
            </div>

            <div className="item">
              <label htmlFor="quantity">Quantity in stock</label>
              <input
                id="quantity"
                type="number"
                min={0}
                value={form.quantity}
                onChange={setField("quantity")}
              />
            </div>

            <div className="item">
              <label htmlFor="vendor">Vendor / brand</label>
              <input id="vendor" type="text" value={form.vendor} onChange={setField("vendor")} />
            </div>

            <div className="item">
              <label htmlFor="type">Listing type</label>
              <select id="type" value={form.type} onChange={setField("type")}>
                <option value="normal">Normal</option>
                <option value="featured">Featured</option>
                <option value="trending">Trending</option>
              </select>
            </div>

            <div className="item description">
              <label htmlFor="description">Description</label>
              <textarea
                id="description"
                placeholder="Fabric, fit, sizing notes, anything a buyer should know."
                value={form.description}
                onChange={setField("description")}
              />
            </div>

            {categories.length > 0 && (
              <div className="item checkboxGroup">
                <label>Categories</label>
                <div className="checkboxList">
                  {categories.map((c) => (
                    <label className="checkboxItem" key={c.id}>
                      <input
                        type="checkbox"
                        value={c.id}
                        checked={form.categoryIds.includes(String(c.id))}
                        onChange={toggleId("categoryIds")}
                      />
                      {c.title}
                    </label>
                  ))}
                </div>
              </div>
            )}

            {subCategories.length > 0 && (
              <div className="item checkboxGroup">
                <label>Sub-categories</label>
                <div className="checkboxList">
                  {subCategories.map((s) => (
                    <label className="checkboxItem" key={s.id}>
                      <input
                        type="checkbox"
                        value={s.id}
                        checked={form.subCategoryIds.includes(String(s.id))}
                        onChange={toggleId("subCategoryIds")}
                      />
                      {s.title}
                    </label>
                  ))}
                </div>
              </div>
            )}

            <div className="item checkboxGroup">
              <label>Flags</label>
              <div className="checkboxList">
                <label className="checkboxItem">
                  <input type="checkbox" checked={form.isNew} onChange={setChecked("isNew")} />
                  Mark as new
                </label>
                <label className="checkboxItem">
                  <input
                    type="checkbox"
                    checked={form.isConsignment}
                    onChange={setChecked("isConsignment")}
                  />
                  Consignment item (sold on behalf of a supplier)
                </label>
              </div>
            </div>

            {form.isConsignment && (
              <div className="item">
                <label htmlFor="supplierWallet">
                  Supplier wallet address <span className="required">*</span>
                </label>
                <input
                  id="supplierWallet"
                  type="text"
                  value={form.supplierWallet}
                  onChange={setField("supplierWallet")}
                  required
                />
                <span className="fieldHint">
                  Must be different from your own treasury wallet and every other settlement wallet.
                </span>
              </div>
            )}

            <button className="sendButton" type="submit" disabled={isSubmitting}>
              {isSubmitting
                ? isEditMode
                  ? "Saving..."
                  : "Adding..."
                : isEditMode
                  ? "Save Changes"
                  : "Add Product"}
            </button>
            {error && <span className="error">{error}</span>}
          </form>
        </div>
      </div>

      <Dialog
        open={isSubmitting}
        PaperProps={{ className: "productSubmitDialog" }}
        aria-labelledby="product-submit-dialog-title"
      >
        <CircularProgress size={36} thickness={4} sx={{ color: "#000" }} />
        <p id="product-submit-dialog-title">
          {isEditMode ? "Saving product…" : "Adding product…"}
        </p>
        <span>Don't close this tab.</span>
      </Dialog>

      <div className="sideContainer">
        {images.map((src, i) => (
          <div className="imageThumb" key={i}>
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
        {UPLOAD_PRESET && images.length < 2 && (
          <UploadWidget
            uwConfig={{
              multiple: false,
              cloudName: CLOUD_NAME,
              uploadPreset: UPLOAD_PRESET,
              folder: "wrhse-products",
              clientAllowedFormats: ["image"],
            }}
            onUpload={(url) => setImages((prev) => [...prev, url])}
          />
        )}
      </div>
    </div>
  );
};

export default ProductForm;
