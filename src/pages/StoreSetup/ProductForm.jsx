// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import {
  IconSparkle,
  IconInfo,
  IconBox,
  IconArrowRight,
} from "./ProductFormIcons";
import { config } from "../../config";
import React, { useEffect, useReducer, useState, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Dialog from "@mui/material/Dialog";
import CircularProgress from "@mui/material/CircularProgress";
import {
  createProduct,
  updateProduct,
  fetchMyCategories,
  fetchMySubCategories,
  fetchMyProducts,
} from "../../api/storeApi";
import { fetchMyStoreProfile } from "../../api/storeProfileApi";
import { useStoreSession } from "./StoreSessionContext";
import UploadWidget from "../../components/UploadWidget/UploadWidget";
import { queryClient } from "../../lib/queryClient";
import { updateProductPriceAndQuantityCaches } from "../../lib/productCache";
import ProductFormFields from "./ProductFormFields";
import "./ProductForm.scss";

const CLOUD_NAME = config.cloudinaryCloudName;
const UPLOAD_PRESET = config.cloudinaryUploadPreset;

// Event listings get a ticket-stage selector instead of the listing type,
// since "Featured" or "Trending" means nothing for a ticket.
const EVENTS_AREA_SLUG = "events";

const emptyForm = {
  title: "",
  description: "",
  price: "",
  quantity: "",
  acceptedPaymentMethods: ["USDC"],
  type: "normal",
  eventStage: "upcoming",
  eventDate: "",
  vendor: "",
  isNew: false,
  isConsignment: false,
  supplierWallet: "",
  categoryIds: [],
  subCategoryIds: [],
};

function productFormReducer(state, action) {
  switch (action.type) {
    case "replace":
      return action.form;
    case "set-field":
      return { ...state, [action.field]: action.value };
    case "toggle-id":
      return {
        ...state,
        [action.field]: action.checked
          ? [...state[action.field], action.value]
          : state[action.field].filter((value) => value !== action.value),
      };
    default:
      return state;
  }
}

const dateInputValue = (value) =>
  value ? new Date(value).toISOString().slice(0, 10) : "";

// Create/edit form: form card on the left, image panel on the right.
// Images are validated separately because UploadWidget keeps its own state.
const ProductForm = () => {
  const { tenantSlug } = useStoreSession();
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditMode = Boolean(id);

  const [form, dispatchForm] = useReducer(productFormReducer, emptyForm);
  // Whether the store is in the Events area. null until the profile loads,
  // so the stage selector doesn't flicker.
  const [isEventsStore, setIsEventsStore] = useState(null);
  const [isPublicStore, setIsPublicStore] = useState(null);
  const [storeLookupFailed, setStoreLookupFailed] = useState(false);
  // Multi-area stores pick categories per area (CategoryPicker.jsx).
  const [storeAreas, setStoreAreas] = useState([]);
  const [images, setImages] = useState([]); // Cloudinary secure_urls
  const [categories, setCategories] = useState([]);
  // Needed to tell whether a multi-area store's product is an event listing.
  const [categoriesLoaded, setCategoriesLoaded] = useState(false);
  // Keeps an already-ticketed product a ticket, so an unrelated edit can't
  // clear its stage.
  const [wasEventListing, setWasEventListing] = useState(false);
  const [subCategories, setSubCategories] = useState([]);
  const [isLoadingProduct, setIsLoadingProduct] = useState(isEditMode);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  // Set from UploadWidget's upload-added until success/close, so the form
  // can't be saved while a photo is still uploading.
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  const creationAttempt = useRef(null);

  // Fallback in case Cloudinary's close event is missed, so the submit
  // button can't stay disabled.
  useEffect(() => {
    if (!isUploadingImage) return;
    const timeoutId = setTimeout(() => setIsUploadingImage(false), 90000);
    return () => clearTimeout(timeoutId);
  }, [isUploadingImage]);

  useEffect(() => {
    Promise.all([
      fetchMyCategories(tenantSlug),
      fetchMySubCategories(tenantSlug),
    ])
      .then(([cats, subs]) => {
        setCategories(cats);
        setSubCategories(subs);
        setCategoriesLoaded(true);
      })
      // Leave categories unloaded on failure: submit stays blocked rather than
      // guessing the product isn't a ticket.
      .catch((err) => setError(err.message || "Could not load categories."));
  }, [tenantSlug]);

  useEffect(() => {
    fetchMyStoreProfile()
      .then((store) => {
        // `area` alone is an API still on single-area stores (mid-deploy).
        const areas = store?.areas ?? (store?.area ? [store.area] : []);
        setStoreAreas(areas);
        setIsEventsStore(areas.some((a) => a.slug === EVENTS_AREA_SLUG));
        setIsPublicStore(store?.isPublic === true);
      })
      // No profile yet means no area, which is fine. A network failure also
      // lands here, so flag it: an events listing saved without a stage would
      // sell but mint no tickets.
      .catch(() => {
        setStoreLookupFailed(true);
        setIsEventsStore(false);
      });
  }, []);

  // Decides the ticket stage, and so whether a sale mints tickets.
  // - Events-only store: always an event listing.
  // - Multi-area store: only when a ticked category is under Events.
  // - No categories ticked: keeps whatever it was before.
  // null while the profile or categories are loading; submit waits.
  let isEventListing;
  if (isEventsStore === null) {
    isEventListing = null;
  } else if (!isEventsStore) {
    // The profile lookup failed, so keep the previous answer rather than
    // clearing an existing ticket's stage.
    isEventListing = storeLookupFailed ? wasEventListing : false;
  } else if (storeAreas.length <= 1) {
    isEventListing = true;
  } else if (!categoriesLoaded) {
    isEventListing = null;
  } else {
    const eventsAreaIds = new Set(
      storeAreas.filter((a) => a.slug === EVENTS_AREA_SLUG).map((a) => a.id),
    );
    const ticked = categories.filter((c) =>
      form.categoryIds.includes(String(c.id)),
    );
    isEventListing =
      ticked.length === 0
        ? wasEventListing
        : ticked.some((c) => eventsAreaIds.has(c.areaId));
  }

  useEffect(() => {
    if (!isEditMode) return;
    const controller = new AbortController();
    // The route doesn't remount when :id changes, so show the skeleton again
    // until the new product loads. Otherwise a submit could send the previous
    // product's fields against the new id.
    setIsLoadingProduct(true);
    setError("");
    fetchMyProducts()
      .then((products) => {
        const product = products.find(
          (candidate) => String(candidate.id) === String(id),
        );
        if (!product) throw new Error("Product not found.");
        if (controller.signal.aborted) return;
        if (product.tenantSlug !== tenantSlug) {
          setError("You can only edit your own products.");
          return;
        }
        dispatchForm({
          type: "replace",
          form: {
            title: product.title || "",
            description: product.description || "",
            price: product.price ?? "",
            quantity: product.quantity ?? "",
            acceptedPaymentMethods: product.acceptedPaymentMethods?.length
              ? product.acceptedPaymentMethods
              : ["USDC"],
            type: product.type || "normal",
            eventStage: product.eventStage || "upcoming",
            eventDate: dateInputValue(product.eventDate),
            vendor: product.vendor || "",
            isNew: !!product.isNew,
            isConsignment: !!product.isConsignment,
            supplierWallet: product.supplierWallet || "",
            categoryIds: (product.categories || []).map((c) => String(c.id)),
            subCategoryIds: (product.subCategories || []).map((s) =>
              String(s.id),
            ),
          },
        });
        setImages([product.img, product.img2].filter(Boolean));
        setWasEventListing(Boolean(product.eventStage));
      })
      .catch((err) => {
        if (err?.name !== "CanceledError" && err?.code !== "ERR_CANCELED") {
          setError(err.message || "Could not load this product.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoadingProduct(false);
      });
    return () => controller.abort();
  }, [id, isEditMode, tenantSlug]);

  const setField = (field) => (e) =>
    dispatchForm({ type: "set-field", field, value: e.target.value });
  const setChecked = (field) => (e) =>
    dispatchForm({ type: "set-field", field, value: e.target.checked });

  const toggleId = (field) => (e) => {
    const { value, checked } = e.target;
    dispatchForm({ type: "toggle-id", field, value, checked });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!e.target.reportValidity()) {
      return;
    }

    // Don't save until we know whether this is an event listing, or a
    // ticket could be saved with no stage.
    if (isEventListing === null) {
      setError("Still loading your store details. Try again in a moment.");
      return;
    }
    if (!isEditMode && storeLookupFailed) {
      setError("Couldn’t load your store profile. Reload before saving.");
      return;
    }

    if (isUploadingImage) {
      setError("Still uploading your photo. Try again in a moment.");
      return;
    }

    // `required` accepts whitespace-only input.
    if (!form.title.trim()) {
      setError("Title is required.");
      return;
    }

    // Same for the supplier wallet: a consignment payout needs a real address.
    if (form.isConsignment && !form.supplierWallet.trim()) {
      setError("A supplier wallet is required for a consignment item.");
      return;
    }
    if (!form.acceptedPaymentMethods.length) {
      setError("Choose at least one accepted payment method.");
      return;
    }

    setIsSubmitting(true);
    setError("");

    const fields = isEditMode
      ? {
          price: form.price === "" ? null : Number(form.price),
          quantity: form.quantity === "" ? null : Number(form.quantity),
          acceptedPaymentMethods: form.acceptedPaymentMethods,
          img: images[0] || null,
          img2: images[1] || null,
        }
      : {
          title: form.title,
          description: form.description,
          price: form.price === "" ? null : Number(form.price),
          // Number() rather than parseInt(), so "5.5" reaches the server and is
          // rejected instead of silently becoming 5.
          quantity: form.quantity === "" ? null : Number(form.quantity),
          acceptedPaymentMethods: form.acceptedPaymentMethods,
          // Send both fields on every write so a product that stops being an event
          // has its old stage cleared.
          type: isEventListing
            ? "normal"
            : isPublicStore === true
              ? form.type
              : "normal",
          eventStage: isEventListing ? form.eventStage : null,
          eventDate: isEventListing ? form.eventDate : null,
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
        const savedProduct = (await updateProduct(id, fields)) || {};
        await updateProductPriceAndQuantityCaches(queryClient, id, {
          price: savedProduct.price ?? fields.price,
          quantity: savedProduct.quantity ?? fields.quantity,
        });
      } else {
        const fingerprint = JSON.stringify(fields);
        if (creationAttempt.current?.fingerprint !== fingerprint) {
          creationAttempt.current = { fingerprint, key: crypto.randomUUID() };
        }
        await createProduct(fields, creationAttempt.current.key);
      }
      await queryClient.invalidateQueries({ queryKey: ["products"] });
      await queryClient.invalidateQueries({
        queryKey: ["merchant-products-overview"],
      });
      await queryClient.invalidateQueries({ queryKey: ["product", id] });
      navigate("/account/store/products");
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          `Could not ${isEditMode ? "update" : "create"} this product.`,
      );
      // A timeout/5xx may follow a committed creation. Identical retries keep
      // their key; a corrected payload gets a new key on the next submission.
      if (
        !isEditMode &&
        err?.response?.status >= 400 &&
        err.response.status < 500 &&
        err.response.status !== 408 &&
        err.response.status !== 429
      ) {
        creationAttempt.current = null;
      }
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
        <div className="formHeader">
          <span className="formHeader__badge">
            <IconSparkle />
            {isEditMode ? "Edit product" : "New product"}
          </span>
          <h1>{isEditMode ? "Edit Product" : "Add Product"}</h1>
          <p className="formHeader__subtitle">
            {isEditMode
              ? "Update the details below. Changes go live as soon as you save."
              : "Add what shoppers need to know. Photos go on the right."}
          </p>
        </div>

        {!UPLOAD_PRESET && (
          <span className="warning">
            Image upload isn't configured yet (VITE_CLOUDINARY_UPLOAD_PRESET is
            missing). You can still save a product without photos and add them
            later.
          </span>
        )}

        <div className="productEditNotice" role="note">
          <IconInfo />
          <span>
            After publishing, price, quantity, photos, and accepted payment
            methods can change. Delete and recreate to change anything else.
          </span>
        </div>

        <div className="wrapper">
          <form onSubmit={handleSubmit}>
            <ProductFormFields
              isEditMode={isEditMode}
              form={form}
              setField={setField}
              toggleId={toggleId}
              storeLookupFailed={storeLookupFailed}
              isEventListing={isEventListing}
              isPublicStore={isPublicStore}
              categories={categories}
              subCategories={subCategories}
              storeAreas={storeAreas}
              setChecked={setChecked}
            />

            <button
              className="sendButton"
              type="submit"
              disabled={
                isSubmitting ||
                isEventListing === null ||
                (!isEditMode && storeLookupFailed) ||
                isUploadingImage
              }
            >
              <span>
                {isSubmitting
                  ? isEditMode
                    ? "Saving..."
                    : "Adding..."
                  : isEditMode
                    ? "Save Changes"
                    : "Add Product"}
              </span>
              {!isSubmitting && <IconArrowRight />}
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
        <CircularProgress
          size={36}
          thickness={4}
          sx={{ color: "var(--color-ink)" }}
        />
        <p id="product-submit-dialog-title">
          {isEditMode ? "Saving product…" : "Adding product…"}
        </p>
        <span>Don't close this tab.</span>
      </Dialog>

      <div className="sideContainer">
        {images.length === 0 && (
          <div className="emptyPhotos">
            <span className="emptyPhotos__icon">
              <IconBox />
            </span>
            <p>No photos yet</p>
            <span>Add up to two clear shots of the product.</span>
          </div>
        )}
        {images.map((src, i) => (
          <div className="imageThumb" key={i}>
            <img src={src} alt="" />
            <button
              type="button"
              onClick={() =>
                setImages((prev) => prev.filter((_, idx) => idx !== i))
              }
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
            onUploadStateChange={setIsUploadingImage}
            // No URL field here, so hide the widget's "paste a URL above" hint.
            hasUrlFallback={false}
          />
        )}
      </div>
    </div>
  );
};

export default ProductForm;
