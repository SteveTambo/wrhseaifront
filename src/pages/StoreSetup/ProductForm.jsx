// @ts-nocheck
import React, { useEffect, useState, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Button from "@mui/material/Button";
import {
  fetchMyCategories,
  fetchMySubCategories,
  fetchMyProducts,
} from "../../api/storeApi";
import { fetchMyStoreProfile } from "../../api/storeProfileApi";
import { useStoreSession } from "./StoreSessionContext";
import { queryClient } from "../../lib/queryClient";
import { showToast } from "../../lib/toastStore";
import { screeningInput } from "../../lib/cinema";
import useProductCreationAttempt from "./useProductCreationAttempt";
import useProductDraft, { emptyProductForm } from "./useProductDraft";
import useProductSubmit from "./useProductSubmit";
import ProductFormEditor from "./ProductFormEditor";
import { productDraftFromListing } from "./productFormData";
import "./ProductForm.scss";

// Event listings get a ticket-stage selector instead of the listing type,
// since "Featured" or "Trending" means nothing for a ticket.
const EVENTS_AREA_SLUG = "events";

// Create/edit form: form card on the left, image panel on the right.
// Images are validated separately because UploadWidget keeps its own state.
const ProductForm = () => {
  const { tenantSlug } = useStoreSession();
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditMode = Boolean(id);

  const [form, dispatchForm] = useProductDraft();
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

  const creationAttempt = useProductCreationAttempt();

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
      dispatchForm({ type: "replace", form: emptyProductForm });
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
    dispatchForm({ type: "replace", form: emptyProductForm });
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
          form: productDraftFromListing(product),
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
  }, [id, isEditMode, tenantSlug, loadAttempt, dispatchForm]);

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

  // Whether the form differs from what was loaded (or from the blank new
  // form), so leaving the page can warn before edits are lost.
  const formSnapshot = JSON.stringify({ form, images });
  const snapshotRef = useRef(formSnapshot);
  snapshotRef.current = formSnapshot;
  const [savedSnapshot, setSavedSnapshot] = useState(null);
  const leavingRef = useRef(false);

  const handleSubmit = useProductSubmit({
    isSubmitting,
    isEditMode,
    loadedProductId,
    id,
    productLoadError,
    isEventListing,
    storeLookupFailed,
    isUploadingImage,
    hasCinemaCategory,
    hasNonCinemaCategory,
    findMissingFields,
    fail,
    isCinemaListing,
    cinemaForm,
    form,
    loadedQuantity,
    loadedAreaId,
    storeAreas,
    images,
    isPublicStore,
    creationAttempt,
    setIsSubmitting,
    setError,
    queryCache: queryClient,
    leavingRef,
    navigate,
  });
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
    <ProductFormEditor
      props={{
        isSubmitting,
        dirty,
        leavingRef,
        isEditMode,
        id,
        isCinemaListing,
        form,
        cinemaForm,
        setCinemaForm,
        handleSubmit,
        storeLookupFailed,
        isEventListing,
        isPublicStore,
        categories,
        subCategories,
        storeAreas,
        setField,
        toggleId,
        setChecked,
        isUploadingImage,
        error,
        images,
        setImages,
        setIsUploadingImage,
      }}
    />
  );
};

export default ProductForm;
