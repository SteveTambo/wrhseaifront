// @ts-nocheck
import SharedDialog from "../../components/SharedDialog/SharedDialog";
import { config } from "../../config";
import { failValidation } from "../../lib/formValidation";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import PaletteOutlinedIcon from "@mui/icons-material/PaletteOutlined";
import React, {
  useCallback,
  useEffect,
  useReducer,
  useRef,
  useState,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Alert, Button, CircularProgress, TextField } from "@mui/material";
import {
  renewStorePublication,
  setMyStoreProfile,
} from "../../api/storeProfileApi";
import { createCategory, fetchMyCategories } from "../../api/storeApi";
import ImageField from "../../components/ImageField/ImageField";
import {
  SUPPORTED_COUNTRIES,
  getCountryName,
  loadDeliveryLocations,
} from "../../lib/deliveryLocations";
import QrCode2OutlinedIcon from "@mui/icons-material/QrCode2Outlined";
import StoreReviewStatus, {
  STORE_SAVED_EVENT,
  reviewStateOf,
} from "./StoreReviewStatus";
import { useOptionalStoreSession } from "./StoreSessionContext";
import StorePublicationPaymentDialog, {
  PUBLICATION_FEE_USDC,
} from "../../components/StorePublicationPaymentDialog/StorePublicationPaymentDialog";
import { useAccountQueryKey } from "../../lib/accountQueryScope";
import { useStoreProfileData } from "./hooks/useStoreProfileData";
import StoreLocationAreasSection from "./StoreLocationAreasSection";
import StoreProfileDetailsSettings from "./StoreProfileDetailsSettings";
import UnsavedChangesGuard from "../../components/UnsavedChangesGuard/UnsavedChangesGuard";
import "../../components/ReportModal/ReportModal.scss";

// A public store can pay for its next year this long before the current one
// ends. Mirrors wrhseapi's PUBLICATION_RENEWAL_WINDOW_DAYS.
const RENEWAL_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

const formatFeeDate = (value) =>
  new Date(value).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

// For the "upload not configured" warning.
const UPLOAD_PRESET = config.cloudinaryUploadPreset;

const initialStoreProfileForm = {
  name: "",
  description: "",
  logoUrl: "",
  bannerUrl: "",
  areaSlugs: [],
  shippingScope: "LOCAL",
  country: "",
  locationCountry: "",
  locationCity: "",
  locationRegion: "",
  isPublic: false,
  acceptsDonations: false,
  donationReason: "",
};

function storeProfileFormReducer(state, action) {
  switch (action.type) {
    case "replace":
      return action.form;
    case "store-saved":
      return {
        ...state,
        name: action.store.name || state.name,
        description: action.store.description || "",
        logoUrl: action.store.logoUrl || "",
        bannerUrl: action.store.bannerUrl || "",
        areaSlugs: action.areaSlugs,
        shippingScope: action.store.shippingScope || state.shippingScope,
        country: action.store.country || "",
        locationCountry: action.store.locationCountry || "",
        locationCity: action.store.locationCity || "",
        locationRegion: action.store.locationRegion || "",
        isPublic: action.store.isPublic !== false,
        acceptsDonations: action.store.acceptsDonations || false,
        donationReason: action.store.donationReason || "",
      };
    case "field":
      return { ...state, [action.field]: action.value };
    case "location-country":
      return {
        ...state,
        locationCountry: action.value,
        locationCity: "",
        locationRegion: "",
      };
    case "location-region":
      return { ...state, locationRegion: action.value, locationCity: "" };
    case "location-city":
      return {
        ...state,
        locationCity: action.city,
        ...(action.region ? { locationRegion: action.region } : {}),
      };
    case "area-slugs":
      return { ...state, areaSlugs: action.value };
    case "shipping-scope":
      return {
        ...state,
        shippingScope: action.value,
        country: action.value === "GLOBAL" ? "" : state.country,
      };
    case "visibility":
      return { ...state, isPublic: action.value === "public" };
    case "donations":
      return {
        ...state,
        acceptsDonations: action.value === "enabled",
        donationReason: action.value === "enabled" ? state.donationReason : "",
      };
    default:
      return state;
  }
}

function isUnchangedLegacyLocation(store, form) {
  return Boolean(
    store?.locationCountry &&
    store.locationCountry === form.locationCountry &&
    store.locationCity === form.locationCity.trim() &&
    !store.locationRegion &&
    !form.locationRegion,
  );
}

// The store's marketplace profile: areas, name, description, logo and
// banner. onSaved(store) lets the setup wizard advance without refetching;
// hideIntro drops the heading when the wizard supplies its own.
const StoreProfileForm = ({ onSaved, hideIntro }) => {
  const tenantSlug = useOptionalStoreSession()?.tenantSlug;
  const [areas, setAreas] = useState([]);
  const [locationStates, setLocationStates] = useState([]);
  const [profileTab, setProfileTab] = useState("details");
  const [form, dispatchForm] = useReducer(
    storeProfileFormReducer,
    initialStoreProfileForm,
  );
  // The saved store, which the review status reflects (not unsaved edits).
  const [store, setStore] = useState(null);
  const [savedAreaSlugs, setSavedAreaSlugs] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingAreas, setSavingAreas] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [shareToken, setShareToken] = useState(null);
  const [qrCodeUrl, setQrCodeUrl] = useState(null);
  const [qrDialogOpen, setQrDialogOpen] = useState(false);
  const [qrError, setQrError] = useState(null);
  const [qrGenerating, setQrGenerating] = useState(false);
  const [areaRemovalWarning, setAreaRemovalWarning] = useState(null);
  const [pendingSave, setPendingSave] = useState(null);
  const [feeDialogOpen, setFeeDialogOpen] = useState(false);
  // True while the fee dialog is paying for a still-public store's next year.
  const [renewingListing, setRenewingListing] = useState(false);

  const publicSiteUrl = (
    config.publicSiteUrl || window.location.origin
  ).replace(/\/+$/, "");
  const privateStoreUrl = shareToken
    ? `${publicSiteUrl}/store/private/${shareToken}`
    : null;

  const profileDataQuery = useStoreProfileData();
  const profileQueryKey = useAccountQueryKey(["merchant-store-profile-data"]);
  const queryClient = useQueryClient();

  const updateProfileCache = useCallback(
    (saved) => {
      queryClient.setQueryData(profileQueryKey, (current) => ({
        areas: current?.areas ?? areas,
        store: saved,
        products: current?.products ?? products,
      }));
    },
    [areas, products, queryClient, profileQueryKey],
  );

  useEffect(() => {
    if (profileDataQuery.isError) {
      setError("Could not load your store profile.");
      setLoading(false);
      return;
    }
    if (!profileDataQuery.data) return;
    const {
      areas: areaList,
      store: myStore,
      products: productList,
    } = profileDataQuery.data;
    setAreas(areaList);
    setProducts(productList);
    if (myStore) {
      const areaSlugs = (
        myStore.areas?.length
          ? myStore.areas
          : myStore.area
            ? [myStore.area]
            : []
      ).map((a) => a.slug);
      setStore(myStore);
      setSavedAreaSlugs(areaSlugs);
      setShareToken(myStore.shareToken || null);
      dispatchForm({
        type: "replace",
        form: {
          name: myStore.name || "",
          description: myStore.description || "",
          logoUrl: myStore.logoUrl || "",
          bannerUrl: myStore.bannerUrl || "",
          areaSlugs,
          shippingScope: myStore.shippingScope || "LOCAL",
          country: myStore.country || "",
          locationCountry: myStore.locationCountry || "",
          locationCity: myStore.locationCity || "",
          locationRegion: myStore.locationRegion || "",
          isPublic: myStore.isPublic !== false,
          acceptsDonations: myStore.acceptsDonations || false,
          donationReason: myStore.donationReason || "",
        },
      });
    }
    setLoading(false);
  }, [profileDataQuery.data, profileDataQuery.isError]);

  useEffect(() => {
    const onStoreSaved = (event) => {
      const saved = event.detail;
      if (!saved) return;
      updateProfileCache(saved);
      const areaSlugs = (
        saved.areas?.length ? saved.areas : saved.area ? [saved.area] : []
      ).map((area) => area.slug);

      setStore(saved);
      setSavedAreaSlugs(areaSlugs);
      setShareToken(saved.shareToken || null);
      dispatchForm({ type: "store-saved", store: saved, areaSlugs });
    };

    window.addEventListener(STORE_SAVED_EVENT, onStoreSaved);
    return () => window.removeEventListener(STORE_SAVED_EVENT, onStoreSaved);
  }, [updateProfileCache]);

  useEffect(() => {
    let cancelled = false;
    if (!form.locationCountry) {
      setLocationStates([]);
      return undefined;
    }
    loadDeliveryLocations(form.locationCountry)
      .then((data) => {
        if (!cancelled) {
          setLocationStates(
            data.states.filter((state) => state.cities?.length),
          );
        }
      })
      .catch(() => {
        if (!cancelled) setLocationStates([]);
      });
    return () => {
      cancelled = true;
    };
  }, [form.locationCountry]);

  const setField = (field) => (e) =>
    dispatchForm({ type: "field", field, value: e.target.value });
  const setValue = (field) => (value) =>
    dispatchForm({ type: "field", field, value });

  const showQrCode = async () => {
    if (!storeLink) return;

    setQrDialogOpen(true);
    setQrError(null);
    setQrCodeUrl(null);
    setQrGenerating(true);
    try {
      // Share tokens and store slugs are unique per store, so the QR is too.
      const QRCode = await import("qrcode");
      setQrCodeUrl(
        await QRCode.toDataURL(storeLink.url, {
          width: 320,
          margin: 2,
          errorCorrectionLevel: "M",
        }),
      );
    } catch {
      setQrError("Could not generate the QR code. Please try again.");
    } finally {
      setQrGenerating(false);
    }
  };

  const reviewState = reviewStateOf(store);
  // The public-store fee is annual. An approved store that didn't renew was
  // made private by the API and is relisted, unreviewed, once it pays again.
  const paidUntil = store?.publicationFeePaidUntil || null;
  // Going private doesn't use up a paid year, so going public again within
  // it needs no fee. Rejected stores pay to reapply. Mirrors wrhseapi's setMe.
  const yearStillPaid =
    Boolean(paidUntil) && new Date(paidUntil).getTime() > Date.now();
  const needsPublicationFee =
    form.isPublic &&
    (reviewState === "rejected" ||
      (store?.isPublic === false && !yearStillPaid));
  const lapsedListing =
    Boolean(store?.publicationLapsedAt) && reviewState === "private";
  const renewalDue =
    Boolean(paidUntil) &&
    store?.isPublic !== false &&
    ["approved", "pending"].includes(reviewState) &&
    new Date(paidUntil).getTime() - Date.now() <= RENEWAL_WINDOW_MS;

  const persistStore = async (areaSlugs, saveAreas, publicationFee) => {
    if (saveAreas) setSavingAreas(true);
    else setSaving(true);
    try {
      // The Areas tab has its own save button. Use persisted profile values
      // for every other field so an unrelated draft cannot be saved by it.
      const profileToSave =
        saveAreas && store
          ? {
              ...form,
              name: store.name || "",
              description: store.description || "",
              logoUrl: store.logoUrl || "",
              bannerUrl: store.bannerUrl || "",
              shippingScope: store.shippingScope || "LOCAL",
              country: store.country || "",
              isPublic: store.isPublic !== false,
              acceptsDonations: store.acceptsDonations || false,
              donationReason: store.donationReason || "",
            }
          : form;
      const saved = await setMyStoreProfile({
        ...profileToSave,
        areaSlugs,
        publicationFeeIntentId: publicationFee?.intentId,
        publicationFeeTxSignature: publicationFee?.txSignature,
      });
      if (publicationFee && reviewStateOf(saved) === "rejected") {
        throw new Error(
          "Payment was verified, but the store was not reopened. Contact support with your transaction signature.",
        );
      }
      if (saveAreas) {
        setSavedAreaSlugs(areaSlugs);
        if (areaSlugs.includes("cinema") && tenantSlug) {
          try {
            const existing = await fetchMyCategories();
            for (const [slug, titles] of [
              ["cinema", ["Screenings"]],
              ["food", ["Snacks", "Drinks"]],
            ]) {
              const area = areas.find((a) => a.slug === slug);
              if (!area || !areaSlugs.includes(slug)) continue;
              for (const title of titles) {
                if (
                  !existing.some(
                    (c) =>
                      c.title.trim().toLowerCase() === title.toLowerCase() &&
                      Number(c.areaId) === Number(area.id),
                  )
                )
                  await createCategory(
                    { title, areaId: area.id },
                    `cinema-default:${tenantSlug}:${area.id}:${title}`,
                  );
              }
            }
          } catch {
            setError(
              "Areas were saved, but Cinema categories could not be created. Add them from Categories.",
            );
          }
        }
        const eventsArea = areas.find((area) => area.slug === "events");
        if (eventsArea && areaSlugs.includes("events") && tenantSlug) {
          try {
            const categories = await fetchMyCategories();
            const hasTicketsCategory = categories.some(
              (category) =>
                category.title.trim().toLowerCase() === "tickets" &&
                Number(category.areaId) === Number(eventsArea.id),
            );
            if (!hasTicketsCategory) {
              await createCategory(
                { title: "Tickets", areaId: eventsArea.id },
                crypto.randomUUID(),
              );
            }
          } catch {
            // The profile save already succeeded. Keep local state in sync
            // and report the optional category setup separately below.
            setError(
              "Areas were saved, but the Tickets category could not be created. Add it from Categories and try again.",
            );
          }
        }
      }
      const wasPending = reviewStateOf(store) === "pending";
      // Some API deployments still return only the primary `area` after a
      // multi-area write. Keep the just-confirmed selection in local state
      // until the next profile read can provide the full area list.
      const savedWithAreas =
        saveAreas && !saved.areas?.length
          ? {
              ...saved,
              areas: areas.filter((area) => areaSlugs.includes(area.slug)),
            }
          : saved;
      updateProfileCache(savedWithAreas);
      setStore(savedWithAreas);
      setShareToken(saved.shareToken || null);
      setSuccess(
        reviewStateOf(saved) === "pending" && !wasPending
          ? "Saved. Your store has been sent for review. Its status is shown above."
          : publicationFee && reviewStateOf(saved) === "approved"
            ? "Payment confirmed. Your store is back on the marketplace."
            : saveAreas
              ? "Areas saved."
              : "Store information saved.",
      );
      onSaved?.(savedWithAreas);
      window.dispatchEvent(
        new CustomEvent(STORE_SAVED_EVENT, { detail: savedWithAreas }),
      );
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          (saveAreas
            ? "Could not save your areas."
            : "Could not save your store profile."),
      );
      // The fee is already on chain. Let the payment dialog retain the paid
      // intent and offer a store-save retry without asking the wallet again.
      if (publicationFee) throw err;
    } finally {
      if (saveAreas) setSavingAreas(false);
      else setSaving(false);
    }
  };

  // Inline and as a toast, so it shows even when the message is off screen.
  const fail = (message) => {
    setError(message);
    failValidation(message);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (reviewStateOf(store) === "pending") return;

    // On the first save there are no products to lose categorisation, so
    // save the areas picked in the form. Existing stores use the separately
    // saved areas.
    const areaSlugsToSave = store ? savedAreaSlugs : form.areaSlugs;
    // Existing stores save areas only through "Save areas" (it checks for
    // products left in a removed area). Saving here would quietly keep the
    // old areas while reporting success.
    const areasChanged =
      store &&
      (form.areaSlugs.length !== savedAreaSlugs.length ||
        form.areaSlugs.some((slug) => !savedAreaSlugs.includes(slug)));
    if (areasChanged) {
      fail(
        'Your area changes aren\'t saved yet. Use "Save areas" on the Areas tab first.',
      );
      setProfileTab("areas");
      return;
    }
    if (!form.name.trim()) {
      fail("Please enter a store name.");
      setProfileTab("details");
      return;
    }
    if (areaSlugsToSave.length === 0) {
      fail("Please choose at least one area.");
      return;
    }
    if (form.shippingScope === "LOCAL" && !form.country) {
      fail("Please select a country for local shipping.");
      return;
    }
    const hasLocation = Boolean(
      form.locationCountry || form.locationRegion || form.locationCity.trim(),
    );
    if (
      hasLocation &&
      !(
        form.locationCountry &&
        form.locationRegion &&
        form.locationCity.trim()
      ) &&
      !isUnchangedLegacyLocation(store, form)
    ) {
      fail(
        "Choose a location country, region, and city, or leave the location blank.",
      );
      setProfileTab("areas");
      return;
    }
    if (form.acceptsDonations && !form.donationReason) {
      fail("Please choose why you are asking for donations.");
      return;
    }

    if (needsPublicationFee) {
      setPendingSave({ areaSlugs: areaSlugsToSave, saveAreas: false });
      setFeeDialogOpen(true);
      return;
    }
    await persistStore(areaSlugsToSave, false, undefined);
  };

  const handleSaveAreas = async () => {
    setError(null);
    setSuccess(null);
    if (form.areaSlugs.length === 0) {
      fail("Please choose at least one area.");
      return;
    }
    const hasLocation = Boolean(
      form.locationCountry || form.locationRegion || form.locationCity.trim(),
    );
    if (
      hasLocation &&
      !(
        form.locationCountry &&
        form.locationRegion &&
        form.locationCity.trim()
      ) &&
      !isUnchangedLegacyLocation(store, form)
    ) {
      fail(
        "Choose a location country, region, and city, or leave the location blank.",
      );
      return;
    }

    const removedAreas = areas.filter(
      (area) =>
        savedAreaSlugs.includes(area.slug) &&
        !form.areaSlugs.includes(area.slug),
    );
    // Filed under a removed area through a category or, for an uncategorised
    // product, directly (the API enforces the same rule).
    const inRemovedArea = (areaId) =>
      areaId != null &&
      removedAreas.some((area) => Number(areaId) === Number(area.id));
    const affectedProducts = products.filter((product) =>
      product.categories?.length
        ? product.categories.some((category) => inRemovedArea(category.areaId))
        : inRemovedArea(product.areaId),
    );
    if (affectedProducts.length > 0) {
      setAreaRemovalWarning({
        areas: removedAreas,
        productCount: affectedProducts.length,
      });
      return;
    }

    if (needsPublicationFee) {
      setPendingSave({ areaSlugs: form.areaSlugs, saveAreas: true });
      setFeeDialogOpen(true);
      return;
    }
    await persistStore(form.areaSlugs, true, undefined);
  };

  const handlePublicationPaid = async (publicationFee) => {
    if (renewingListing) {
      const saved = await renewStorePublication(publicationFee);
      updateProfileCache(saved);
      setStore(saved);
      setSuccess(
        `Payment confirmed. Your public listing is paid until ${formatFeeDate(saved.publicationFeePaidUntil)}.`,
      );
      window.dispatchEvent(
        new CustomEvent(STORE_SAVED_EVENT, { detail: saved }),
      );
      return;
    }
    const save = pendingSave;
    if (save) {
      await persistStore(save.areaSlugs, save.saveAreas, publicationFee);
      setPendingSave(null);
    }
  };

  const openRenewal = () => {
    setError(null);
    setSuccess(null);
    setRenewingListing(true);
    setFeeDialogOpen(true);
  };

  // Whether the form differs from the saved store, so leaving the page can
  // warn before edits are lost. The baseline is retaken after the load and
  // after every save (`store` changes), once the form has been refilled.
  const formSnapshot = JSON.stringify(form);
  const snapshotRef = useRef(formSnapshot);
  snapshotRef.current = formSnapshot;
  const [savedSnapshot, setSavedSnapshot] = useState(null);
  useEffect(() => {
    setSavedSnapshot(loading ? null : snapshotRef.current);
  }, [loading, store]);
  const dirty = savedSnapshot !== null && formSnapshot !== savedSnapshot;

  if (loading) {
    return <CircularProgress size={28} />;
  }

  // Warn when a save would start a new review.
  const relistsLapsed = form.isPublic && lapsedListing;
  const startsReview =
    form.isPublic &&
    store?.isPublic === false &&
    reviewState !== "rejected" &&
    !lapsedListing;
  const reapplyingAfterRejection = form.isPublic && reviewState === "rejected";
  const awaitingReview = reviewState === "pending";
  const showPrivateAccess =
    Boolean(shareToken) && (!form.isPublic || awaitingReview);
  // A live public store gets its public link and QR code instead (for posters, stalls and
  // social posts). Only once it is actually public: not while saving it public, nor in review.
  const storeSlug = store?.tenantSlug || tenantSlug;
  const showPublicAccess =
    Boolean(storeSlug) &&
    store?.isPublic === true &&
    form.isPublic &&
    !awaitingReview;
  const storeLink = showPrivateAccess
    ? { kind: "private", url: privateStoreUrl }
    : showPublicAccess
      ? {
          kind: "public",
          url: `${publicSiteUrl}/store/${encodeURIComponent(storeSlug)}`,
        }
      : null;
  const qrIsPublic = storeLink?.kind === "public";
  const visibilityHint = form.isPublic
    ? reapplyingAfterRejection
      ? "Your store was not approved. Saving changes will submit a new paid review application."
      : relistsLapsed
        ? `Saving takes the ${PUBLICATION_FEE_USDC} USDC annual fee and puts your store back on the marketplace. It doesn't need a new review.`
        : startsReview
          ? yearStillPaid
            ? `Switching to public sends your store for review. Your listing is already paid until ${formatFeeDate(paidUntil)}, so there's no fee. It stays unlisted until it's approved.`
            : `Switching to public sends your store for review and takes the ${PUBLICATION_FEE_USDC} USDC annual fee. It stays unlisted until it's approved.`
          : paidUntil
            ? `Public stores are reviewed before they're listed in the marketplace. Your listing is paid until ${formatFeeDate(paidUntil)}.`
            : "Public stores are reviewed before they're listed in the marketplace."
    : "Private stores aren't listed anywhere, so they don't need review.";

  return (
    <div className="storeSetupPanel storeProfileEditor">
      <UnsavedChangesGuard dirty={dirty} />
      {!hideIntro && (
        <>
          <h2>Store Profile</h2>
          <p>
            This is how your store appears when buyers browse the marketplace.
          </p>
        </>
      )}

      <StoreReviewStatus store={store} />

      {renewalDue && (
        <Alert
          severity="warning"
          sx={{ mb: 2 }}
          action={
            <Button color="inherit" size="small" onClick={openRenewal}>
              Renew now
            </Button>
          }
        >
          Your public listing is paid until {formatFeeDate(paidUntil)}. Renew
          for another year ({PUBLICATION_FEE_USDC} USDC) to stay on the
          marketplace. After that date the store becomes private until you
          renew.
        </Alert>
      )}
      {lapsedListing && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Your annual public listing fee ran out on{" "}
          {formatFeeDate(store.publicationLapsedAt)}, so your store is private
          for now. Switch it back to public and save to pay the{" "}
          {PUBLICATION_FEE_USDC} USDC annual fee. It returns to the marketplace
          straight away, without a new review.
        </Alert>
      )}

      {!UPLOAD_PRESET && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Image upload isn't configured yet (VITE_CLOUDINARY_UPLOAD_PRESET is
          missing). You can still paste image URLs directly below.
        </Alert>
      )}

      <div
        className="storeSetupSegmented storeProfileTabs"
        role="tablist"
        aria-label="Store profile sections"
      >
        <button
          type="button"
          role="tab"
          id="store-profile-details-tab"
          aria-selected={profileTab === "details"}
          aria-controls="store-profile-details"
          className={profileTab === "details" ? "isActive" : ""}
          onClick={() => setProfileTab("details")}
        >
          Store details
        </button>
        <button
          type="button"
          role="tab"
          id="store-profile-areas-tab"
          aria-selected={profileTab === "areas"}
          aria-controls="store-profile-areas"
          className={profileTab === "areas" ? "isActive" : ""}
          onClick={() => setProfileTab("areas")}
        >
          Areas
        </button>
      </div>

      <form onSubmit={handleSubmit} className="storeSetupForm" noValidate>
        <section
          role="tabpanel"
          id="store-profile-details"
          aria-labelledby="store-profile-details-tab"
          hidden={profileTab !== "details"}
        >
          <div className="storeProfileCard">
            <div className="storeProfileCardHeading">
              <span className="storeEditorGraphic" aria-hidden="true">
                <StorefrontOutlinedIcon />
              </span>
              <span className="storeProfileEyebrow">01 / Identity</span>
              <h3>Your store, at a glance</h3>
              <p>Give buyers a name to remember and a reason to visit.</p>
            </div>
            <TextField
              fullWidth
              margin="normal"
              label="Store name"
              value={form.name}
              onChange={setField("name")}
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
          </div>
          <div className="storeProfileCard">
            <div className="storeProfileCardHeading">
              <span className="storeEditorGraphic" aria-hidden="true">
                <PaletteOutlinedIcon />
              </span>
              <span className="storeProfileEyebrow">02 / Visual identity</span>
              <h3>Make it yours</h3>
              <p>Bring your storefront to life with a logo and cover image.</p>
            </div>
            <div className="storeProfileMediaGrid">
              <div className="storeProfileMedia storeProfileMedia--logo">
                <ImageField
                  label="Logo"
                  helperText="A square image works best."
                  value={form.logoUrl}
                  onChange={setValue("logoUrl")}
                  folder="wrhse-stores/logos"
                />
              </div>
              <div className="storeProfileMedia storeProfileMedia--banner">
                <ImageField
                  label="Banner"
                  helperText="A wide image shown at the top of your store page."
                  value={form.bannerUrl}
                  onChange={setValue("bannerUrl")}
                  folder="wrhse-stores/banners"
                />
              </div>
            </div>
          </div>
        </section>

        <StoreLocationAreasSection
          profileTab={profileTab}
          form={form}
          dispatchForm={dispatchForm}
          locationStates={locationStates}
          areas={areas}
          store={store}
          handleSaveAreas={handleSaveAreas}
          savingAreas={savingAreas}
          saving={saving}
          areaRemovalWarning={areaRemovalWarning}
          setAreaRemovalWarning={setAreaRemovalWarning}
          supportedCountries={SUPPORTED_COUNTRIES}
          getCountryName={getCountryName}
        />
        <StoreProfileDetailsSettings
          profileTab={profileTab}
          form={form}
          dispatchForm={dispatchForm}
          setField={setField}
          store={store}
          visibilityHint={visibilityHint}
          storeLink={storeLink}
          showQrCode={showQrCode}
          supportedCountries={SUPPORTED_COUNTRIES}
          getCountryName={getCountryName}
        />

        {error && (
          <Alert severity="error" sx={{ mt: 3, mb: 1 }}>
            {error}
          </Alert>
        )}
        {success && (
          <Alert severity="success" sx={{ mt: 3, mb: 1 }}>
            {success}
          </Alert>
        )}

        {!awaitingReview && (
          <Button
            type="submit"
            className="storeProfileSave"
            variant="contained"
            sx={{ mt: success || error ? 1 : 3 }}
            disabled={saving}
          >
            {saving ? <CircularProgress size={22} /> : "Save changes"}
          </Button>
        )}
      </form>

      <StorePublicationPaymentDialog
        open={feeDialogOpen}
        onClose={() => {
          setFeeDialogOpen(false);
          setRenewingListing(false);
        }}
        onPaid={handlePublicationPaid}
        renewal={renewingListing || relistsLapsed}
      />

      <SharedDialog
        open={qrDialogOpen}
        onClose={() => setQrDialogOpen(false)}
        aria-labelledby="private-store-qr-title"
        slotProps={{ paper: { className: "reportModal" } }}
      >
        <div className="reportModalHeader">
          <div className="reportModalTitle">
            <span className="reportModalIcon reportModalIcon--neutral">
              <QrCode2OutlinedIcon fontSize="small" />
            </span>
            <h3 id="private-store-qr-title">
              {qrIsPublic ? "Store QR code" : "Private store QR code"}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setQrDialogOpen(false)}
            aria-label="Close"
          >
            ×
          </button>
        </div>
        <p>
          {qrIsPublic
            ? "Scan this code to open your store. Print it or share it so buyers can find you."
            : "Scan this code to open your private store link on another device."}
        </p>
        <div className="qrModalBody">
          {qrGenerating && <CircularProgress aria-label="Generating QR code" />}
          {qrError && <Alert severity="error">{qrError}</Alert>}
          {!qrGenerating && qrCodeUrl && (
            <img
              src={qrCodeUrl}
              alt={
                qrIsPublic
                  ? "QR code for your store link"
                  : "QR code for your private store link"
              }
              width="320"
              height="320"
              className="qrModalImage"
            />
          )}
        </div>
        <div className="reportModalButtons">
          <button
            type="button"
            className="reportCancelBtn"
            onClick={() => setQrDialogOpen(false)}
          >
            Close
          </button>
        </div>
      </SharedDialog>
    </div>
  );
};

export default StoreProfileForm;
