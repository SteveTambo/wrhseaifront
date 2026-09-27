import SharedDialog from "../../components/SharedDialog/SharedDialog";
import { config } from "../../config";
import React, { useCallback, useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Alert,
  Autocomplete,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  FormControl,
  FormHelperText,
  InputLabel,
  ListItemText,
  MenuItem,
  Select,
  TextField,
} from "@mui/material";
import { setMyStoreProfile } from "../../api/storeProfileApi";
import { createCategory, fetchMyCategories } from "../../api/storeApi";
import ImageField from "../../components/ImageField/ImageField";
import {
  SUPPORTED_COUNTRIES,
  getCountryName,
  loadDeliveryLocations,
} from "../../lib/deliveryLocations";
import ContentCopyOutlinedIcon from "@mui/icons-material/ContentCopyOutlined";
import QrCode2OutlinedIcon from "@mui/icons-material/QrCode2Outlined";
import StoreReviewStatus, {
  STORE_SAVED_EVENT,
  reviewStateOf,
} from "./StoreReviewStatus";
import { useOptionalStoreSession } from "./StoreSessionContext";
import StorePublicationPaymentDialog from "../../components/StorePublicationPaymentDialog/StorePublicationPaymentDialog";
import { useStoreProfileData } from "./hooks/useStoreProfileData";
import "../../components/ReportModal/ReportModal.scss";

// Only needed here for the "upload isn't configured" warning banner below
// — ImageField itself reads this internally too.
const UPLOAD_PRESET = config.cloudinaryUploadPreset;

// Sets the tenant's public marketplace profile — which Areas it appears
// under (Fashion Merch / Accessories / ..., any number), display name, description,
// logo/banner. Distinct from AccountPayments (payments key) and from
// Products/Categories (the catalog itself) — this is purely "how this
// store shows up when a buyer browses the marketplace."
// onSaved (optional) fires with the saved store object right after a
// successful save — lets the onboarding wizard advance to the next step
// without a second round trip to re-check "is this done yet." hideIntro
// (optional) drops this component's own heading/description — used when
// the onboarding wizard's StepCard already provides that framing, so the
// two don't stack redundantly.
const StoreProfileForm = ({ onSaved, hideIntro }) => {
  const tenantSlug = useOptionalStoreSession()?.tenantSlug;
  const [areas, setAreas] = useState([]);
  const [locationCities, setLocationCities] = useState([]);
  const [profileTab, setProfileTab] = useState("details");
  const [form, setForm] = useState({
    name: "",
    description: "",
    logoUrl: "",
    bannerUrl: "",
    // Every area the store is listed in, in the areas list's own order --
    // the API takes the first as the store's primary area.
    areaSlugs: [],
    // GLOBAL: visible to buyers in any of the 5 countries WRHSE serves.
    // LOCAL: visible only to buyers detected in `country` — see
    // wrhseapi's store.controller.js (find/findOne) for the actual
    // buyer-side filtering this setting drives.
    shippingScope: "LOCAL",
    country: "",
    locationCountry: "",
    locationCity: "",
    // New stores start private (see the initial-setup lock on the
    // Store visibility field below, and wrhseapi's setMe, which now
    // enforces this server-side too regardless of what a client sends).
    isPublic: false,
    acceptsDonations: false,
    donationReason: "",
  });
  // The store as saved — drives the review status card, which reflects what
  // is actually on record rather than unsaved edits in the form.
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

  const publicSiteUrl = (
    config.publicSiteUrl || window.location.origin
  ).replace(/\/+$/, "");
  const privateStoreUrl = shareToken
    ? `${publicSiteUrl}/store/private/${shareToken}`
    : null;

  const profileDataQuery = useStoreProfileData();
  const queryClient = useQueryClient();

  const updateProfileCache = useCallback(
    (saved) => {
      queryClient.setQueryData(["merchant-store-profile-data"], (current) => ({
        areas: current?.areas ?? areas,
        store: saved,
        products: current?.products ?? products,
      }));
    },
    [areas, products, queryClient],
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
      setForm({
        name: myStore.name || "",
        description: myStore.description || "",
        logoUrl: myStore.logoUrl || "",
        bannerUrl: myStore.bannerUrl || "",
        areaSlugs,
        shippingScope: myStore.shippingScope || "LOCAL",
        country: myStore.country || "",
        locationCountry: myStore.locationCountry || "",
        locationCity: myStore.locationCity || "",
        isPublic: myStore.isPublic !== false,
        acceptsDonations: myStore.acceptsDonations || false,
        donationReason: myStore.donationReason || "",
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
      setForm((current) => ({
        ...current,
        name: saved.name || current.name,
        description: saved.description || "",
        logoUrl: saved.logoUrl || "",
        bannerUrl: saved.bannerUrl || "",
        areaSlugs,
        shippingScope: saved.shippingScope || current.shippingScope,
        country: saved.country || "",
        locationCountry: saved.locationCountry || "",
        locationCity: saved.locationCity || "",
        isPublic: saved.isPublic !== false,
        acceptsDonations: saved.acceptsDonations || false,
        donationReason: saved.donationReason || "",
      }));
    };

    window.addEventListener(STORE_SAVED_EVENT, onStoreSaved);
    return () => window.removeEventListener(STORE_SAVED_EVENT, onStoreSaved);
  }, [updateProfileCache]);

  useEffect(() => {
    let cancelled = false;
    if (!form.locationCountry) {
      setLocationCities([]);
      return undefined;
    }
    loadDeliveryLocations(form.locationCountry)
      .then((data) => {
        if (!cancelled) {
          setLocationCities(
            [
              ...new Set(data.states.flatMap((state) => state.cities || [])),
            ].sort((a, b) => a.localeCompare(b)),
          );
        }
      })
      .catch(() => {
        if (!cancelled) setLocationCities([]);
      });
    return () => {
      cancelled = true;
    };
  }, [form.locationCountry]);

  const setField = (field) => (e) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));
  const setValue = (field) => (value) =>
    setForm((f) => ({ ...f, [field]: value }));

  const showQrCode = async () => {
    if (!privateStoreUrl) return;

    setQrDialogOpen(true);
    setQrError(null);
    setQrCodeUrl(null);
    setQrGenerating(true);
    try {
      // The share token is unique to this private store, so the encoded
      // URL — and therefore the QR code — is unique as well.
      const QRCode = await import("qrcode");
      setQrCodeUrl(
        await QRCode.toDataURL(privateStoreUrl, {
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
  const needsPublicationFee =
    form.isPublic && (store?.isPublic === false || reviewState === "rejected");

  const persistStore = async (areaSlugs, saveAreas, publicationFee) => {
    if (saveAreas) setSavingAreas(true);
    else setSaving(true);
    try {
      const saved = await setMyStoreProfile({
        ...form,
        areaSlugs,
        publicationFeeIntentId: publicationFee?.intentId,
        publicationFeeTxSignature: publicationFee?.txSignature,
      });
      if (publicationFee && reviewStateOf(saved) === "rejected") {
        setError(
          "Payment was completed, but the store was not reopened for review. Please contact support with your transaction signature.",
        );
        return;
      }
      if (saveAreas) {
        setSavedAreaSlugs(areaSlugs);
        const eventsArea = areas.find((area) => area.slug === "events");
        if (eventsArea && areaSlugs.includes("events") && tenantSlug) {
          const categories = await fetchMyCategories(tenantSlug);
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
    } finally {
      if (saveAreas) setSavingAreas(false);
      else setSaving(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (reviewStateOf(store) === "pending") return;

    // A brand-new store (this is its very first save) has no separate
    // "Save areas" step to have gone through first — that step exists
    // to warn about products losing categorisation when an EXISTING
    // store's areas change, which can't happen before the store (and
    // therefore its products) exist. So here, unlike below, validate
    // and persist whatever is currently picked in the field — not
    // savedAreaSlugs, which for a first save is always still empty and
    // previously rejected a visibly-selected area with a misleading
    // "Please choose at least one area."
    const areaSlugsToSave = store ? savedAreaSlugs : form.areaSlugs;
    if (!form.name.trim()) {
      setError("Please enter a store name.");
      setProfileTab("details");
      return;
    }
    if (areaSlugsToSave.length === 0) {
      setError("Please choose at least one area.");
      return;
    }
    if (form.shippingScope === "LOCAL" && !form.country) {
      setError("Please select a country for local shipping.");
      return;
    }
    if (Boolean(form.locationCountry) !== Boolean(form.locationCity.trim())) {
      setError("Choose both a location country and city, or leave both blank.");
      setProfileTab("areas");
      return;
    }
    if (form.acceptsDonations && !form.donationReason) {
      setError("Please choose why you are asking for donations.");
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
      setError("Please choose at least one area.");
      return;
    }
    if (Boolean(form.locationCountry) !== Boolean(form.locationCity.trim())) {
      setError("Choose both a location country and city, or leave both blank.");
      return;
    }

    const removedAreas = areas.filter(
      (area) =>
        savedAreaSlugs.includes(area.slug) &&
        !form.areaSlugs.includes(area.slug),
    );
    const affectedProducts = products.filter((product) =>
      product.categories?.some((category) =>
        removedAreas.some(
          (area) => Number(category.areaId) === Number(area.id),
        ),
      ),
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
    const save = pendingSave;
    setPendingSave(null);
    if (save)
      await persistStore(save.areaSlugs, save.saveAreas, publicationFee);
  };

  if (loading) {
    return <CircularProgress size={28} />;
  }

  // Public listing is what review is for, so say so where the choice is
  // made — and warn before a save that would start a fresh review.
  const startsReview =
    form.isPublic && store?.isPublic === false && reviewState !== "rejected";
  const reapplyingAfterRejection = form.isPublic && reviewState === "rejected";
  const awaitingReview = reviewState === "pending";
  const showPrivateAccess =
    Boolean(shareToken) && (!form.isPublic || awaitingReview);
  const visibilityHint = form.isPublic
    ? reapplyingAfterRejection
      ? "Your store was not approved. Saving changes will submit a new paid review application."
      : startsReview
        ? "Switching to public sends your store for review. It stays unlisted until it's approved."
        : "Public stores are reviewed before they're listed in the marketplace."
    : "Private stores aren't listed anywhere, so they don't need review.";

  return (
    <div className="storeSetupPanel">
      {!hideIntro && (
        <>
          <h2>Store Profile</h2>
          <p>
            This is how your store appears when buyers browse the marketplace.
          </p>
        </>
      )}

      <StoreReviewStatus store={store} />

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

          <ImageField
            label="Logo"
            helperText="A square image works best."
            value={form.logoUrl}
            onChange={setValue("logoUrl")}
            folder="wrhse-stores/logos"
          />
          <ImageField
            label="Banner"
            helperText="A wide image shown at the top of your store page."
            value={form.bannerUrl}
            onChange={setValue("bannerUrl")}
            folder="wrhse-stores/banners"
          />
        </section>

        <section
          role="tabpanel"
          id="store-profile-areas"
          aria-labelledby="store-profile-areas-tab"
          hidden={profileTab !== "areas"}
        >
          <h3 className="storeProfileSectionHeading">Store location</h3>
          <p className="storeProfileSectionDescription">
            Choose the country and city where your store is based. Buyers see
            your city as one grouped map location.
          </p>
          <FormControl fullWidth margin="normal">
            <InputLabel id="store-location-country-label">
              Location country
            </InputLabel>
            <Select
              labelId="store-location-country-label"
              label="Location country"
              value={form.locationCountry}
              onChange={(e) =>
                setForm((current) => ({
                  ...current,
                  locationCountry: e.target.value,
                  locationCity: "",
                }))
              }
            >
              {SUPPORTED_COUNTRIES.map((code) => (
                <MenuItem key={code} value={code}>
                  {getCountryName(code)}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <Autocomplete
            options={[
              ...new Set(
                [...locationCities, form.locationCity].filter(Boolean),
              ),
            ]}
            value={form.locationCity}
            onChange={(_, value) =>
              setForm((current) => ({ ...current, locationCity: value || "" }))
            }
            onInputChange={(_, value) =>
              setForm((current) => ({ ...current, locationCity: value }))
            }
            disabled={!form.locationCountry}
            renderInput={(params) => (
              <TextField
                {...params}
                label="City"
                margin="normal"
                helperText="City only. Your exact address is never shown on the map."
              />
            )}
          />

          <FormControl
            fullWidth
            margin="normal"
            className="storeSetupAreasField"
          >
            <InputLabel id="area-label">Areas</InputLabel>
            <Select
              labelId="area-label"
              label="Areas"
              multiple
              MenuProps={{
                PaperProps: { className: "storeSetupAreaMenu" },
                MenuListProps: { className: "storeSetupAreaMenuList" },
              }}
              value={form.areaSlugs}
              onChange={(e) => {
                // A string only when the browser autofills the field.
                const picked =
                  typeof e.target.value === "string"
                    ? e.target.value.split(",")
                    : e.target.value;
                // Kept in the list's own order rather than click order, so
                // the primary area (the first) doesn't depend on click order.
                setForm((f) => ({
                  ...f,
                  areaSlugs: areas
                    .map((a) => a.slug)
                    .filter((slug) => picked.includes(slug)),
                }));
              }}
              renderValue={(selected) => {
                const selectedAreas = areas.filter((a) =>
                  selected.includes(a.slug),
                );
                return (
                  <span className="storeSetupAreaValue">
                    {selectedAreas.length > 0 ? (
                      selectedAreas.map((area) => (
                        <Chip key={area.slug} label={area.name} size="small" />
                      ))
                    ) : (
                      <span className="storeSetupAreaPlaceholder">
                        Choose areas
                      </span>
                    )}
                  </span>
                );
              }}
            >
              <div className="storeSetupAreaMenuHeading">
                <strong>Where do you sell?</strong>
                <span>{form.areaSlugs.length} selected</span>
              </div>
              {areas.map((area) => (
                <MenuItem
                  key={area.id}
                  value={area.slug}
                  className="storeSetupAreaMenuItem"
                >
                  <Checkbox
                    size="small"
                    checked={form.areaSlugs.includes(area.slug)}
                  />
                  <ListItemText primary={area.name} />
                </MenuItem>
              ))}
            </Select>
            <FormHelperText>
              {store
                ? "Pick every area your store sells in."
                : "Pick every area your store sells in. Saved along with the rest of this form below."}
            </FormHelperText>
            {store && (
              <Button
                type="button"
                variant="outlined"
                onClick={handleSaveAreas}
                disabled={savingAreas || saving}
                sx={{ mt: 1, alignSelf: "flex-start" }}
              >
                {savingAreas ? <CircularProgress size={20} /> : "Save areas"}
              </Button>
            )}
          </FormControl>
        </section>

        {areaRemovalWarning && (
          <SharedDialog
            open
            onClose={() => setAreaRemovalWarning(null)}
            aria-labelledby="area-removal-warning-title"
            slotProps={{ paper: { className: "reportModal" } }}
          >
            <div className="reportModalHeader">
              <div className="reportModalTitle">
                <span className="reportModalIcon">!</span>
                <h3 id="area-removal-warning-title">
                  Delete products before removing this area
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAreaRemovalWarning(null)}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            <p>
              {areaRemovalWarning.productCount} product
              {areaRemovalWarning.productCount === 1 ? " is" : "s are"} filed
              under{" "}
              {areaRemovalWarning.areas.map((area) => area.name).join(", ")}.
              You must delete those products first, then remove the area.
            </p>
            <div className="reportModalButtons">
              <button
                type="button"
                className="reportCancelBtn"
                onClick={() => setAreaRemovalWarning(null)}
              >
                Close
              </button>
            </div>
          </SharedDialog>
        )}

        <div
          className="storeProfileDetailsSettings"
          hidden={profileTab !== "details"}
        >
          <FormControl fullWidth margin="normal">
            <InputLabel id="shipping-scope-label">Shipping</InputLabel>
            <Select
              labelId="shipping-scope-label"
              label="Shipping"
              value={form.shippingScope}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  shippingScope: e.target.value,
                  // country only means anything for LOCAL — drop it the
                  // moment the merchant switches to GLOBAL rather than
                  // leaving a stale value they'd have to notice and clear
                  // themselves.
                  country: e.target.value === "GLOBAL" ? "" : f.country,
                }))
              }
              required
            >
              <MenuItem value="LOCAL">Local. One country only</MenuItem>
              <MenuItem value="GLOBAL">
                Global. All {SUPPORTED_COUNTRIES.length} countries WRHSE serves
              </MenuItem>
            </Select>
          </FormControl>

          {form.shippingScope === "LOCAL" && (
            <FormControl fullWidth margin="normal">
              <InputLabel id="shipping-country-label">Country</InputLabel>
              <Select
                labelId="shipping-country-label"
                label="Country"
                value={form.country}
                onChange={setField("country")}
                required
              >
                {SUPPORTED_COUNTRIES.map((code) => (
                  <MenuItem key={code} value={code}>
                    {getCountryName(code)}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          )}

          <FormControl fullWidth margin="normal">
            <InputLabel id="store-visibility-label">
              Store visibility
            </InputLabel>
            <Select
              labelId="store-visibility-label"
              label="Store visibility"
              value={form.isPublic ? "public" : "private"}
              // Locked during initial setup (no store saved yet) — a store
              // has to exist, privately, before the public journey (review
              // + publication fee once it's already public) makes sense.
              // wrhseapi's setMe enforces this server-side too, so this
              // isn't the only thing standing between a new store and
              // skipping straight to public.
              disabled={!store}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  isPublic: e.target.value === "public",
                }))
              }
            >
              <MenuItem value="public">
                Public. Show in marketplace areas
              </MenuItem>
              <MenuItem value="private">
                Private. Only people with your link can view it
              </MenuItem>
            </Select>
            <FormHelperText>
              {store
                ? visibilityHint
                : "New stores start private. You can switch to public once your initial setup is saved."}
            </FormHelperText>
          </FormControl>

          {showPrivateAccess && (
            <TextField
              fullWidth
              margin="normal"
              label="Private store link"
              value={privateStoreUrl}
              helperText="Share this unique link with people you want to visit your store."
              InputProps={{
                readOnly: true,
                endAdornment: (
                  <>
                    <Button
                      size="small"
                      startIcon={<ContentCopyOutlinedIcon fontSize="small" />}
                      onClick={() =>
                        navigator.clipboard?.writeText(privateStoreUrl)
                      }
                    >
                      Copy
                    </Button>
                    <Button
                      size="small"
                      startIcon={<QrCode2OutlinedIcon fontSize="small" />}
                      onClick={showQrCode}
                    >
                      QR code
                    </Button>
                  </>
                ),
              }}
            />
          )}

          <FormControl fullWidth margin="normal">
            <InputLabel id="donations-enabled-label">Donations</InputLabel>
            <Select
              labelId="donations-enabled-label"
              label="Donations"
              value={form.acceptsDonations ? "enabled" : "disabled"}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  acceptsDonations: e.target.value === "enabled",
                  donationReason:
                    e.target.value === "enabled" ? f.donationReason : "",
                }))
              }
            >
              <MenuItem value="disabled">Donations off</MenuItem>
              <MenuItem value="enabled">Accept donations</MenuItem>
            </Select>
          </FormControl>

          {form.acceptsDonations && (
            <FormControl fullWidth margin="normal" required>
              <InputLabel id="donation-reason-label">
                Donation reason
              </InputLabel>
              <Select
                labelId="donation-reason-label"
                label="Donation reason"
                value={form.donationReason}
                onChange={setField("donationReason")}
              >
                <MenuItem value="Community support">Community support</MenuItem>
                <MenuItem value="Keep our small business growing">
                  Keep our small business growing
                </MenuItem>
                <MenuItem value="Fund a creative project">
                  Fund a creative project
                </MenuItem>
                <MenuItem value="Support a charitable cause">
                  Support a charitable cause
                </MenuItem>
                <MenuItem value="Help with emergency recovery">
                  Help with emergency recovery
                </MenuItem>
              </Select>
            </FormControl>
          )}
        </div>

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
        onClose={() => setFeeDialogOpen(false)}
        onPaid={handlePublicationPaid}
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
            <h3 id="private-store-qr-title">Private store QR code</h3>
          </div>
          <button
            type="button"
            onClick={() => setQrDialogOpen(false)}
            aria-label="Close"
          >
            ×
          </button>
        </div>
        <p>Scan this code to open your private store link on another device.</p>
        <div className="qrModalBody">
          {qrGenerating && <CircularProgress aria-label="Generating QR code" />}
          {qrError && <Alert severity="error">{qrError}</Alert>}
          {!qrGenerating && qrCodeUrl && (
            <img
              src={qrCodeUrl}
              alt="QR code for your private store link"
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
