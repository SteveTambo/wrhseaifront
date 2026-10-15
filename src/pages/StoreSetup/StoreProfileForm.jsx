// @ts-nocheck
import { config } from "../../config";
import { failValidation } from "../../lib/formValidation";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { CircularProgress } from "@mui/material";
import {
  SUPPORTED_COUNTRIES,
  getCountryName,
  loadDeliveryLocations,
} from "../../lib/deliveryLocations";
import { STORE_SAVED_EVENT, reviewStateOf } from "./StoreReviewStatus";
import { useOptionalStoreSession } from "./StoreSessionContext";
import { PUBLICATION_FEE_USDC } from "../../components/StorePublicationPaymentDialog/StorePublicationPaymentDialog";
import { useAccountQueryKey } from "../../lib/accountQueryScope";
import { useStoreProfileData } from "./hooks/useStoreProfileData";
import useStoreProfileDraft from "./useStoreProfileDraft";
import StoreProfileFormView from "./StoreProfileFormView";
import {
  handlePaidStorePublication,
  persistStoreProfile,
  saveStoreProfileAreas,
  submitStoreProfile,
} from "./storeProfileActions";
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
  const [form, dispatchForm] = useStoreProfileDraft();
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
  }, [profileDataQuery.data, profileDataQuery.isError, dispatchForm]);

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
  }, [updateProfileCache, dispatchForm]);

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

  // Inline and as a toast, so validation remains visible above the form.
  const fail = (message) => {
    setError(message);
    failValidation(message);
  };

  const actionContext = {
    areas,
    form,
    store,
    reviewState,
    tenantSlug,
    savedAreaSlugs,
    products,
    needsPublicationFee,
    setSaving,
    setSavingAreas,
    setSavedAreaSlugs,
    setError,
    setSuccess,
    updateProfileCache,
    setStore,
    setShareToken,
    onSaved,
    fail,
    setProfileTab,
    isUnchangedLegacyLocation,
    setPendingSave,
    setFeeDialogOpen,
    setAreaRemovalWarning,
    renewingListing,
    pendingSave,
    formatFeeDate,
  };
  const persistStore = (areaSlugs, saveAreas, publicationFee) =>
    persistStoreProfile({
      ...actionContext,
      areaSlugs,
      saveAreas,
      publicationFee,
    });
  const handleSubmit = (event) =>
    submitStoreProfile(event, { ...actionContext, persistStore });
  const handleSaveAreas = () =>
    saveStoreProfileAreas({ ...actionContext, persistStore });
  const handlePublicationPaid = (publicationFee) =>
    handlePaidStorePublication(publicationFee, {
      ...actionContext,
      persistStore,
    });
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
    <StoreProfileFormView
      props={{
        hideIntro,
        dirty,
        store,
        renewalDue,
        openRenewal,
        paidUntil,
        formatFeeDate,
        lapsedListing,
        uploadPresetConfigured: Boolean(UPLOAD_PRESET),
        profileTab,
        setProfileTab,
        handleSubmit,
        form,
        setField,
        setValue,
        locationStates,
        areas,
        dispatchForm,
        handleSaveAreas,
        savingAreas,
        saving,
        areaRemovalWarning,
        setAreaRemovalWarning,
        supportedCountries: SUPPORTED_COUNTRIES,
        getCountryName,
        visibilityHint,
        storeLink,
        showQrCode,
        error,
        success,
        awaitingReview,
        dialogs: {
          feeDialogOpen,
          setFeeDialogOpen,
          handlePublicationPaid,
          renewingListing,
          setRenewingListing,
          relistsLapsed,
          qrDialogOpen,
          setQrDialogOpen,
          qrIsPublic,
          qrGenerating,
          qrError,
          qrCodeUrl,
        },
      }}
    />
  );
};

export default StoreProfileForm;
