// @ts-nocheck
import {
  IconSparkle,
  IconInfo,
  IconBox,
  IconArrowRight,
} from "./ProductFormIcons";
import { config } from "../../config";
import React, { useEffect, useReducer, useState, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import UnsavedChangesGuard from "../../components/UnsavedChangesGuard/UnsavedChangesGuard";
import Dialog from "@mui/material/Dialog";
import CircularProgress from "@mui/material/CircularProgress";
import Button from "@mui/material/Button";
import { PublicKey } from "@solana/web3.js";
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
import { showToast } from "../../lib/toastStore";
import { updateProductPriceAndQuantityCaches } from "../../lib/productCache";
import { screeningInput, screeningPayload } from "../../lib/cinema";
import CinemaScreeningFields from "./CinemaScreeningFields";
import CinemaCancellationPanel from "./CinemaCancellationPanel";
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
  areaId: "",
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
  const [loadedProductId, setLoadedProductId] = useState(null);
  const [loadedQuantity, setLoadedQuantity] = useState(null);
  const [loadedAreaId, setLoadedAreaId] = useState(null);
  const [productLoadError, setProductLoadError] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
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
    Promise.all([fetchMyCategories(), fetchMySubCategories()])
      .then(([cats, subs]) => {
        setCategories(cats);
        setSubCategories(subs);
        setCategoriesLoaded(true);
      })
      // Leave categories unloaded on failure: submit stays blocked rather than
      // guessing the product isn't a ticket.
      .catch((err) =>
        setError(err?.response?.data?.message || "Could not load categories."),
      );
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
        ? storeAreas.some(
            (area) =>
              area.slug === EVENTS_AREA_SLUG &&
              String(area.id) === String(form.areaId),
          ) || wasEventListing
        : ticked.some(
            (c) =>
              eventsAreaIds.has(c.areaId) ||
              (c.areaId == null &&
                storeAreas.some((area) => area.slug === EVENTS_AREA_SLUG)),
          );
  }

  useEffect(() => {
    if (!isEditMode) {
      setIsLoadingProduct(false);
      setLoadedProductId(null);
      setLoadedQuantity(null);
      setLoadedAreaId(null);
      setProductLoadError("");
      dispatchForm({ type: "replace", form: emptyForm });
      setImages([]);
      setWasEventListing(false);
      setCinemaForm(screeningInput());
      return;
    }
    let cancelled = false;
    // The route doesn't remount when :id changes. Clear old fields and lock
    // saving until this exact product has loaded successfully.
    setIsLoadingProduct(true);
    setLoadedProductId(null);
    setLoadedQuantity(null);
    setLoadedAreaId(null);
    setProductLoadError("");
    setError("");
    dispatchForm({ type: "replace", form: emptyForm });
    setImages([]);
    setWasEventListing(false);
    // The editor stays mounted when :id changes, so the previous product's
    // screening must not outlive it (it would keep the movie fields up and
    // stock locked on an ordinary product).
    setCinemaForm(screeningInput());
    fetchMyProducts()
      .then((products) => {
        const product = products.find(
          (candidate) => String(candidate.id) === String(id),
        );
        if (!product) throw new Error("Product not found.");
        if (cancelled) return;
        if (product.tenantSlug !== tenantSlug) {
          throw new Error("You can only edit your own products.");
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
            areaId: product.areaId == null ? "" : String(product.areaId),
            categoryIds: (product.categories || []).map((c) => String(c.id)),
            subCategoryIds: (product.subCategories || []).map((s) =>
              String(s.id),
            ),
          },
        });
        if (product.admissionKind === "CINEMA")
          setCinemaForm({
            ...screeningInput(product.cinemaScreening),
            id: product.cinemaScreening.id,
          });
        setImages([product.img, product.img2].filter(Boolean));
        setWasEventListing(Boolean(product.eventStage));
        setLoadedQuantity(product.quantity ?? null);
        setLoadedAreaId(product.areaId ?? null);
        setLoadedProductId(String(id));
      })
      .catch((err) => {
        if (!cancelled) {
          // A failed request shows the API's message, not axios's
          // "Request failed with status code N"; the errors thrown above
          // ("Product not found.") are already readable.
          const message =
            (err?.response ? err.response.data?.message : err?.message) ||
            "Could not load this product.";
          setProductLoadError(message);
          setError(message);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingProduct(false);
      });
    return () => {
      cancelled = true;
    };
  }, [id, isEditMode, tenantSlug, loadAttempt]);

  const [cinemaForm, setCinemaForm] = useState(() => screeningInput());
  const selectedCategoryAreas = categories
    .filter((c) => form.categoryIds.includes(String(c.id)))
    .map((c) => String(c.areaId));
  const cinemaArea = storeAreas.find((area) => area.slug === "cinema");
  const isCinemaListing =
    Boolean(
      cinemaArea &&
      (selectedCategoryAreas.includes(String(cinemaArea.id)) ||
        (!form.categoryIds.length &&
          (String(form.areaId) === String(cinemaArea.id) ||
            storeAreas.length === 1))),
    ) || Boolean(cinemaForm.id);
  const hasCinemaCategory =
    Boolean(cinemaArea) &&
    selectedCategoryAreas.includes(String(cinemaArea.id));
  const hasNonCinemaCategory =
    Boolean(cinemaArea) &&
    selectedCategoryAreas.some((areaId) => areaId !== String(cinemaArea.id));
  const setField = (field) => (e) =>
    dispatchForm({ type: "set-field", field, value: e.target.value });
  const setChecked = (field) => (e) =>
    dispatchForm({ type: "set-field", field, value: e.target.checked });

  const toggleId = (field) => (e) => {
    const { value, checked } = e.target;
    dispatchForm({ type: "toggle-id", field, value, checked });
  };

  // Every validation failure shows inline and as a toast. The form has
  // noValidate: the native "Please fill out this field" bubble never appears
  // in the Capacitor WebView, so a missing field used to fail silently.
  const fail = (message, fieldId) => {
    setError(message);
    showToast(message, "error", 5000);
    if (fieldId) {
      document
        .getElementById(fieldId)
        ?.scrollIntoView?.({ block: "center", behavior: "smooth" });
    }
  };

  // Mirrors the fields marked required in ProductFormFields.jsx, and the
  // event end date the API demands of every ticket (EVENT_DETAILS_REQUIRED).
  const findMissingFields = () => {
    const missing = [];
    const blank = (value) => String(value ?? "").trim() === "";
    if (!isEditMode && blank(form.title)) missing.push(["Title", "title"]);
    if (blank(form.price)) missing.push(["Price", "price"]);
    if (!isCinemaListing && blank(form.quantity))
      missing.push(["Quantity in stock", "quantity"]);
    if (!isEditMode && isEventListing && blank(form.eventDate)) {
      missing.push(["Event end date", "eventDate"]);
    }
    if (
      form.categoryIds.length === 0 &&
      storeAreas.length > 1 &&
      blank(form.areaId)
    ) {
      missing.push(["Store area", "productAreaId"]);
    }
    if (form.isConsignment && blank(form.supplierWallet)) {
      missing.push(["Supplier wallet address", "supplierWallet"]);
    }
    return missing;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (isEditMode && loadedProductId !== String(id)) {
      fail(productLoadError || "Load this product before saving changes.");
      return;
    }

    // Don't save until we know whether this is an event listing, or a
    // ticket could be saved with no stage.
    if (isEventListing === null) {
      fail("Still loading your store details. Try again in a moment.");
      return;
    }
    if (!isEditMode && storeLookupFailed) {
      fail("Couldn’t load your store profile. Reload before saving.");
      return;
    }

    if (isUploadingImage) {
      fail("Still uploading your photo. Try again in a moment.");
      return;
    }

    if (hasCinemaCategory && hasNonCinemaCategory) {
      fail(
        "Cinema screenings can only use Cinema categories. Remove the selection from the other area before continuing.",
      );
      return;
    }

    const missing = findMissingFields();
    if (missing.length) {
      fail(
        `Please fill in: ${missing.map(([label]) => label).join(", ")}.`,
        missing[0][1],
      );
      return;
    }

    if (!(Number(form.price) >= 1)) {
      fail("Price must be at least 1 USDC.", "price");
      return;
    }
    let cinemaScreening;
    if (isCinemaListing && !isEditMode) {
      try {
        cinemaScreening = screeningPayload(cinemaForm);
      } catch (error) {
        fail(error.message, "cinema-movieTitle");
        return;
      }
    }
    const quantity = isCinemaListing ? 0 : Number(form.quantity);
    if (!Number.isInteger(quantity) || quantity < 0) {
      fail("Quantity must be a whole number, 0 or more.", "quantity");
      return;
    }

    if (form.isConsignment) {
      try {
        new PublicKey(form.supplierWallet.trim());
      } catch {
        fail("Enter a valid Solana supplier wallet address.", "supplierWallet");
        return;
      }
    }
    if (!form.acceptedPaymentMethods.length) {
      fail("Choose at least one accepted payment method.");
      return;
    }

    setIsSubmitting(true);
    setError("");

    const editedQuantity = form.quantity === "" ? null : Number(form.quantity);
    const quantityChanged = editedQuantity !== loadedQuantity;
    const fields = isEditMode
      ? {
          price: form.price === "" ? null : Number(form.price),
          ...(!isCinemaListing && quantityChanged
            ? { quantity: editedQuantity, expectedQuantity: loadedQuantity }
            : {}),
          acceptedPaymentMethods: form.acceptedPaymentMethods,
          img: images[0] || null,
          img2: images[1] || null,
          ...(form.categoryIds.length === 0 &&
          storeAreas.length > 1 &&
          form.areaId !== "" &&
          Number(form.areaId) !== Number(loadedAreaId)
            ? { areaId: Number(form.areaId) }
            : {}),
          ...(form.isConsignment
            ? { supplierWallet: form.supplierWallet.trim() }
            : {}),
        }
      : {
          title: form.title,
          description: form.description,
          price: form.price === "" ? null : Number(form.price),
          // Number() rather than parseInt(), so "5.5" reaches the server and is
          // rejected instead of silently becoming 5.
          quantity: isCinemaListing
            ? null
            : form.quantity === ""
              ? null
              : Number(form.quantity),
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
          ...(isCinemaListing
            ? { admissionKind: "CINEMA", cinemaScreening }
            : {}),
          vendor: form.vendor,
          isNew: form.isNew,
          isConsignment: form.isConsignment,
          supplierWallet: form.isConsignment ? form.supplierWallet : null,
          img: images[0] || null,
          img2: images[1] || null,
          categories: form.categoryIds.map(Number),
          subCategories: form.subCategoryIds.map(Number),
          ...(!form.categoryIds.length && form.areaId !== ""
            ? { areaId: Number(form.areaId) }
            : {}),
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
      leavingRef.current = true;
      navigate("/account/store/products");
    } catch (err) {
      fail(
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

  // Whether the form differs from what was loaded (or from the blank new
  // form), so leaving the page can warn before edits are lost.
  const formSnapshot = JSON.stringify({ form, images });
  const snapshotRef = useRef(formSnapshot);
  snapshotRef.current = formSnapshot;
  const [savedSnapshot, setSavedSnapshot] = useState(null);
  const leavingRef = useRef(false);
  useEffect(() => {
    setSavedSnapshot(isLoadingProduct ? null : snapshotRef.current);
  }, [isLoadingProduct, loadedProductId, id]);
  const dirty = savedSnapshot !== null && formSnapshot !== savedSnapshot;

  if (isEditMode && (isLoadingProduct || loadedProductId !== String(id))) {
    return (
      <div className="productFormPage">
        <div className="formContainer">
          <h1>Edit Product</h1>
          {!isLoadingProduct && (
            <div role="alert" className="error">
              {productLoadError || "Product details were not loaded."}
              <Button
                size="small"
                color="inherit"
                onClick={() => setLoadAttempt((count) => count + 1)}
              >
                Retry
              </Button>
            </div>
          )}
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
      <UnsavedChangesGuard dirty={dirty} bypassRef={leavingRef} />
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
            methods can change. You can also correct a consignment supplier
            wallet. Delete and recreate to change other listing details.
          </span>
        </div>

        <div className="wrapper">
          {isCinemaListing && isEditMode && (
            <CinemaCancellationPanel productId={String(id)} />
          )}
          <form onSubmit={handleSubmit} noValidate>
            {isCinemaListing && (
              <CinemaScreeningFields
                value={cinemaForm}
                onChange={setCinemaForm}
                readOnly={isEditMode}
              />
            )}
            <ProductFormFields
              isEditMode={isEditMode}
              form={form}
              setField={setField}
              toggleId={toggleId}
              storeLookupFailed={storeLookupFailed}
              isEventListing={isEventListing}
              isCinemaListing={isCinemaListing}
              wasEventListing={wasEventListing}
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
