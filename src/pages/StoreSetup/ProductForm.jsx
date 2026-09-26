import ProductFlags from "./ProductFlags";
import {
  IconSparkle,
  IconTag,
  IconInfo,
  IconAlignLeft,
  IconGrid,
  IconBox,
  IconArrowRight,
} from "./ProductFormIcons";
import { config } from "../../config";
import React, { useEffect, useState } from "react";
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
import CategoryPicker from "./CategoryPicker";
import { useStoreSession } from "./StoreSessionContext";
import UploadWidget from "../../components/UploadWidget/UploadWidget";
import { queryClient } from "../../lib/queryClient";
import { updateProductPriceAndQuantityCaches } from "../../lib/productCache";
import "./ProductForm.scss";

const CLOUD_NAME = config.cloudinaryCloudName;
const UPLOAD_PRESET = config.cloudinaryUploadPreset;

// Which area's stores sell events. The stage selector below replaces the
// listing-type one for these, because "Featured" and "Trending" say
// nothing useful about a ticket - what a buyer needs to know is where the
// sale has got to.
const EVENTS_AREA_SLUG = "events";

// Mirrors the EventStage enum in wrhseapi's schema.prisma. The values are
// the enum's; the labels are what a merchant reads.
const EVENT_STAGES = [
  { value: "upcoming", label: "Upcoming" },
  { value: "early_bird", label: "Early bird" },
  { value: "advance", label: "Advance" },
  { value: "sold_out", label: "Sold out" },
];

const ACCEPTED_PAYMENT_METHODS = [
  { value: "USDC", label: "USDC", hint: "USD-pegged checkout" },
  { value: "HBX", label: "$HBX", hint: "WRHSE token checkout" },
];

// Small inline line-icons for the form's section headers — same idea as
// Cradle's newPostPage.jsx icon set, redrawn here so this file has no
// dependency on Cradle's component. Kept local since this is the only
// place in WRHSE that needs this exact set.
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

const dateInputValue = (value) =>
  value ? new Date(value).toISOString().slice(0, 10) : "";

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
  // Whether the store is in the Events area at all, from its own profile.
  // The product itself has no area; whether IT is an event listing also
  // depends on its ticked categories -- see isEventListing below. null
  // while unknown, so the selector doesn't flip from one kind to the other
  // after the profile arrives.
  const [isEventsStore, setIsEventsStore] = useState(null);
  const [isPublicStore, setIsPublicStore] = useState(null);
  const [storeLookupFailed, setStoreLookupFailed] = useState(false);
  // The store's areas, from the same profile lookup: a store in several
  // picks categories through a toggle per area (CategoryPicker.jsx).
  const [storeAreas, setStoreAreas] = useState([]);
  const [images, setImages] = useState([]); // [img, img2] — Cloudinary secure_urls
  const [categories, setCategories] = useState([]);
  // Which area each category is filed under is what decides whether a
  // multi-area store's product is an event listing (see isEventListing).
  const [categoriesLoaded, setCategoriesLoaded] = useState(false);
  // Edit mode: whether the product was already an event listing when
  // loaded. Keeps an uncategorised ticket a ticket (see isEventListing),
  // rather than an unrelated edit silently clearing its stage.
  const [wasEventListing, setWasEventListing] = useState(false);
  const [subCategories, setSubCategories] = useState([]);
  const [isLoadingProduct, setIsLoadingProduct] = useState(isEditMode);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  // True between UploadWidget's "upload-added" and "success"/"close"
  // events — without this, nothing stopped Add Product from being
  // clicked while a photo was still mid-upload, saving the listing with
  // no image and silently dropping whatever the merchant had just
  // picked. See UploadWidget.jsx's own comment for why "close" (fires
  // no matter how the widget session ends) is what makes this safe
  // rather than a way to get the form permanently stuck.
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  // Regenerated (not just generated once) — see handleSubmit's catch
  // block for why. See wrhseapi's lib/idempotentCreate.js for how this
  // is used. Only relevant in create mode; updateProduct isn't a
  // create, so it's never sent there.
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    crypto.randomUUID(),
  );

  // Safety net, not the primary mechanism — Cloudinary's "close" event
  // should always clear isUploadingImage on its own (see UploadWidget's
  // comment). This just guarantees the submit button can never be stuck
  // disabled forever if that event is ever missed for some reason this
  // wasn't tested against.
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
      // Not marked loaded on failure: for a store in Events and other areas
      // that leaves isEventListing unknown, and submit blocked, rather than
      // guessing "not a ticket" for what might be one.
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
      // A merchant who hasn't set a profile yet legitimately has no area,
      // so falling back to "not an events store" is right for them. But a
      // network failure lands here too, and for an events merchant that
      // would silently save a listing with no ticket stage — which sells
      // fine and then admits nobody. Flagged so the form can say so rather
      // than quietly producing a broken listing.
      .catch(() => {
        setStoreLookupFailed(true);
        setIsEventsStore(false);
      });
  }, []);

  // Whether this product is an event listing. That decides the ticket
  // stage, and so whether a sale mints tickets. Every listing of an
  // Events-only store is one, as before. A store in Events and other areas
  // lists a ticket when one of its ticked categories is filed under
  // Events: a ticket stage on its Hoodies would be misleading, and saving
  // one would mint tickets for them. With no category ticked at all, a new
  // product isn't a ticket, but one that already was stays one: it shows
  // on the Events page regardless, and an unrelated edit clearing its stage
  // would leave it selling without minting tickets. null while that can't
  // be told yet (profile or categories still loading); submit waits on it.
  let isEventListing;
  if (isEventsStore === null) {
    isEventListing = null;
  } else if (!isEventsStore) {
    // A failed profile lookup lands here too (see its catch above). For a
    // product that was already a ticket, "not an events store" is a guess,
    // and saving on it cleared the stage -- the ticket then sold without
    // minting tickets. Keep what it was instead.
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
    // React Router doesn't remount this component just because :id
    // changes between two matches of the same route (e.g. SPA
    // back/forward between /products/1/edit and /products/2/edit) — so
    // without resetting this here, the OLD product's fields stayed
    // rendered and editable (isLoadingProduct was already false from the
    // previous id) during the window before the new fetch resolved. A
    // submit in that window sent the previous product's field values
    // against the new id. Setting this back to true re-shows the
    // skeleton below until the new product has actually loaded.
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
        setForm({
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
    setForm((f) => ({ ...f, [field]: e.target.value }));
  const setChecked = (field) => (e) =>
    setForm((f) => ({ ...f, [field]: e.target.checked }));

  const toggleId = (field) => (e) => {
    const { value, checked } = e.target;
    setForm((f) => ({
      ...f,
      [field]: checked
        ? [...f[field], value]
        : f[field].filter((v) => v !== value),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!e.target.reportValidity()) {
      return;
    }

    // isEventListing is null until the store profile (and, for a store in
    // Events and other areas, the categories) arrive, and the fields below
    // read it as a plain boolean — so submitting during that window saved
    // eventStage: null on what should have been a ticket. The selector
    // isn't rendered yet either, so nothing looked wrong: the listing sold
    // and then minted no tickets. Wait for the answer instead of guessing.
    if (isEventListing === null) {
      setError("Still loading your store details. Try again in a moment.");
      return;
    }
    if (!isEditMode && storeLookupFailed) {
      setError("Couldn’t load your store profile. Reload before saving.");
      return;
    }

    // Nothing previously blocked this: a merchant could pick a photo and
    // click Add Product before Cloudinary's upload actually finished,
    // saving the listing with no image and no indication the photo they
    // just chose never made it in.
    if (isUploadingImage) {
      setError("Still uploading your photo. Try again in a moment.");
      return;
    }

    // HTML's native `required` doesn't trim whitespace, so a title of
    // "   " passes reportValidity() above — the server catches it, but
    // only after a full round trip and an "Adding…" spinner for what
    // looked like valid input.
    if (!form.title.trim()) {
      setError("Title is required.");
      return;
    }

    // Same reasoning: the supplier wallet field's `required` only
    // renders/applies when isConsignment is checked, but a single space
    // still satisfies it. A consignment item with no real wallet is a
    // listing flagged for a payout that has nowhere to go.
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
          // Number(), not parseInt() — parseInt silently truncates "5.5" to
          // 5 with no warning to the merchant. Sending the real value lets
          // the server's own quantity.int() reject it properly instead.
          quantity: form.quantity === "" ? null : Number(form.quantity),
          acceptedPaymentMethods: form.acceptedPaymentMethods,
          // An event listing sets a stage and leaves the listing type at its
          // default; every other listing does the reverse. Both are sent on
          // every write (rather than one being omitted) so a product that
          // stops being an event (its Events category unticked, or its store
          // leaving Events) has its stale stage cleared, not left behind.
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
        await createProduct(fields, idempotencyKey);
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
      // Create only: a "failed" request might have actually succeeded
      // server-side (the response just never made it back — a network
      // drop, not a rejection) under the OLD idempotencyKey. If the
      // merchant then edits a field and resubmits while still reusing
      // that key, wrhseapi's idempotentCreate finds the first attempt's
      // row and returns IT unchanged with a 200 — silently discarding
      // the edit, with no error shown, since ProductForm never inspects
      // the response body. A fresh key on any failure means a retry is
      // always treated as a new attempt: this trades a rare duplicate
      // product (only possible if the first attempt truly did succeed
      // AND the merchant resubmits with no edits at all) for the much
      // worse failure mode of silently losing a correction with no sign
      // anything went wrong.
      if (!isEditMode) setIdempotencyKey(crypto.randomUUID());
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
            {isEditMode ? (
              <div className="formSection">
                <div className="formSection__header">
                  <span className="formSection__icon">
                    <IconTag />
                  </span>
                  <span>
                    <span className="formSection__title">Update product</span>
                    <span className="formSection__caption">
                      You can change the price, quantity, photos, and accepted
                      payment methods.
                    </span>
                  </span>
                </div>
                <div className="formSection__grid">
                  <div className="item">
                    <label htmlFor="title">
                      Title <span className="required">*</span>
                    </label>
                    <input
                      id="title"
                      type="text"
                      placeholder="e.g. Oversized Logo Hoodie"
                      value={form.title}
                      readOnly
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
                      min={1}
                      step="0.01"
                      value={form.price}
                      onChange={setField("price")}
                      required
                    />
                  </div>

                  <div className="item">
                    <label htmlFor="quantity">
                      Quantity in stock <span className="required">*</span>
                    </label>
                    <input
                      id="quantity"
                      type="number"
                      min={0}
                      step={1}
                      value={form.quantity}
                      onChange={setField("quantity")}
                      required
                    />
                  </div>

                  <div
                    className="item checkboxGroup acceptedPaymentMethods"
                    role="group"
                    aria-labelledby="acceptedPaymentMethodsLabel"
                  >
                    <span
                      className="groupLabel"
                      id="acceptedPaymentMethodsLabel"
                    >
                      Accepted payment currencies{" "}
                      <span className="required">*</span>
                    </span>
                    <div className="checkboxList">
                      {ACCEPTED_PAYMENT_METHODS.map((method) => (
                        <label
                          className="checkboxItem"
                          htmlFor={`accepted-payment-${method.value}`}
                          aria-label={method.label}
                          key={method.value}
                        >
                          <input
                            id={`accepted-payment-${method.value}`}
                            type="checkbox"
                            value={method.value}
                            checked={form.acceptedPaymentMethods.includes(
                              method.value,
                            )}
                            onChange={toggleId("acceptedPaymentMethods")}
                          />
                          <span>
                            <strong>{method.label}</strong>
                            <small>{method.hint}</small>
                          </span>
                        </label>
                      ))}
                    </div>
                    <span className="fieldHint">
                      HBX appears at checkout only when this listing accepts it.
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <div className="formSection">
                  <div className="formSection__header">
                    <span className="formSection__icon">
                      <IconTag />
                    </span>
                    <span>
                      <span className="formSection__title">Product basics</span>
                      <span className="formSection__caption">
                        What shoppers see first
                      </span>
                    </span>
                  </div>
                  <div className="formSection__grid">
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
                        min={1}
                        step="0.01"
                        value={form.price}
                        onChange={setField("price")}
                        required
                      />
                    </div>

                    {/* Required: a blank saved as no stock, so the listing went
                        up looking fine and could never be bought. */}
                    <div className="item">
                      <label htmlFor="quantity">
                        Quantity in stock <span className="required">*</span>
                      </label>
                      <input
                        id="quantity"
                        type="number"
                        min={0}
                        step={1}
                        value={form.quantity}
                        onChange={setField("quantity")}
                        required
                      />
                    </div>

                    <div className="item">
                      <label htmlFor="vendor">Vendor / brand</label>
                      <input
                        id="vendor"
                        type="text"
                        value={form.vendor}
                        onChange={setField("vendor")}
                      />
                    </div>

                    <div
                      className="item checkboxGroup acceptedPaymentMethods"
                      role="group"
                      aria-labelledby="acceptedPaymentMethodsLabel"
                    >
                      <span
                        className="groupLabel"
                        id="acceptedPaymentMethodsLabel"
                      >
                        Accepted payment currencies{" "}
                        <span className="required">*</span>
                      </span>
                      <div className="checkboxList">
                        {ACCEPTED_PAYMENT_METHODS.map((method) => (
                          <label
                            className="checkboxItem"
                            htmlFor={`accepted-payment-${method.value}`}
                            aria-label={method.label}
                            key={method.value}
                          >
                            <input
                              id={`accepted-payment-${method.value}`}
                              type="checkbox"
                              value={method.value}
                              checked={form.acceptedPaymentMethods.includes(
                                method.value,
                              )}
                              onChange={toggleId("acceptedPaymentMethods")}
                            />
                            <span>
                              <strong>{method.label}</strong>
                              <small>{method.hint}</small>
                            </span>
                          </label>
                        ))}
                      </div>
                      <span className="fieldHint">
                        HBX appears at checkout only when this listing accepts
                        it.
                      </span>
                    </div>

                    {storeLookupFailed && (
                      <div className="item">
                        <p className="productFormWarning">
                          Couldn&apos;t load your store profile, so ticket
                          settings aren&apos;t available. If this is an events
                          store. Reload before saving. Otherwise the listing
                          will sell without issuing tickets.
                        </p>
                      </div>
                    )}

                    {!isEditMode && isEventListing ? (
                      <>
                        <div className="item">
                          <label htmlFor="eventDate">
                            Event end date <span className="required">*</span>
                          </label>
                          <input
                            id="eventDate"
                            type="date"
                            value={form.eventDate}
                            onChange={setField("eventDate")}
                            required
                          />
                          <span className="fieldHint">
                            Shown on each ticket and used to protect post-event
                            admission records. Be sure once set, as changing it
                            once published is not possible
                          </span>
                        </div>
                        <div className="item">
                          <label htmlFor="eventStage">Ticket stage</label>
                          <select
                            id="eventStage"
                            value={form.eventStage}
                            onChange={setField("eventStage")}
                          >
                            {EVENT_STAGES.map((stage) => (
                              <option key={stage.value} value={stage.value}>
                                {stage.label}
                              </option>
                            ))}
                          </select>
                          <span className="fieldHint">
                            Shown on the listing so buyers can see where the
                            sale has got to.
                          </span>
                        </div>
                      </>
                    ) : (
                      <div className="item">
                        <label htmlFor="type">Listing type</label>
                        <select
                          id="type"
                          value={form.type}
                          onChange={setField("type")}
                          disabled={isPublicStore !== true}
                        >
                          <option value="normal">Normal</option>
                          <option value="featured">Featured</option>
                          <option value="trending">Trending</option>
                        </select>
                        {isPublicStore !== true && (
                          <span className="fieldHint">
                            Private stores use Normal listings.
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="formSection">
                  <div className="formSection__header">
                    <span className="formSection__icon">
                      <IconAlignLeft />
                    </span>
                    <span>
                      <span className="formSection__title">Description</span>
                      <span className="formSection__caption">
                        Sell the piece
                      </span>
                    </span>
                  </div>
                  <div className="formSection__grid">
                    <div className="item description">
                      <label htmlFor="description">Description</label>
                      <textarea
                        id="description"
                        placeholder="Fabric, fit, sizing notes, anything a buyer should know."
                        value={form.description}
                        onChange={setField("description")}
                      />
                    </div>
                  </div>
                </div>

                {(categories.length > 0 || subCategories.length > 0) && (
                  <div className="formSection">
                    <div className="formSection__header">
                      <span className="formSection__icon">
                        <IconGrid />
                      </span>
                      <span>
                        <span className="formSection__title">Categories</span>
                        <span className="formSection__caption">
                          Where this shows up in your catalog
                        </span>
                      </span>
                    </div>
                    <div className="formSection__grid">
                      {categories.length > 0 && (
                        <div
                          className="item checkboxGroup"
                          role="group"
                          aria-labelledby="productCategoriesLabel"
                        >
                          <span
                            className="groupLabel"
                            id="productCategoriesLabel"
                          >
                            Categories
                          </span>
                          <CategoryPicker
                            categories={categories}
                            areas={storeAreas}
                            selectedIds={form.categoryIds}
                            onToggle={toggleId("categoryIds")}
                          />
                        </div>
                      )}

                      {subCategories.length > 0 && (
                        <div
                          className="item checkboxGroup"
                          role="group"
                          aria-labelledby="productSubCategoriesLabel"
                        >
                          <span
                            className="groupLabel"
                            id="productSubCategoriesLabel"
                          >
                            Sub-categories
                          </span>
                          <div className="checkboxList">
                            {subCategories.map((s) => (
                              <label className="checkboxItem" key={s.id}>
                                <input
                                  type="checkbox"
                                  value={s.id}
                                  checked={form.subCategoryIds.includes(
                                    String(s.id),
                                  )}
                                  onChange={toggleId("subCategoryIds")}
                                />
                                {s.title}
                              </label>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <ProductFlags
                  form={form}
                  setChecked={setChecked}
                  setField={setField}
                />
              </>
            )}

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
            // Unlike ImageField's pairing of a URL TextField + this
            // widget, this image section has no URL input at all — the
            // widget's default "paste a URL above" fallback text would
            // point at a field that doesn't exist here.
            hasUrlFallback={false}
          />
        )}
      </div>
    </div>
  );
};

export default ProductForm;
