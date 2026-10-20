import { useState } from "react";
import PanelSkeleton from "../../components/PanelSkeleton/PanelSkeleton";
import { config } from "../../config";
import type { StoreProfile } from "../../api/storeProfileApi";
import {
  SUPPORTED_COUNTRIES,
  getCountryName,
} from "../../lib/deliveryLocations";
import { useOptionalStoreSession } from "./StoreSessionContext";
import useStoreProfileDraft, {
  type StoreProfileDraft,
} from "./useStoreProfileDraft";
import StoreProfileFormView from "./StoreProfileFormView";
import { formatFeeDate } from "./storeProfileHelpers";
import useStoreProfileActions from "./useStoreProfileActions";
import useStoreProfileDataState from "./useStoreProfileDataState";
import useStoreProfileDirtyState from "./useStoreProfileDirtyState";
import useStoreProfilePresentation from "./useStoreProfilePresentation";
import useStoreProfileQrCode from "./useStoreProfileQrCode";
import type { StoreArea } from "./storeProfileActionTypes";
import "../../components/ReportModal/ReportModal.scss";

const UPLOAD_PRESET = config.cloudinaryUploadPreset;

interface StoreProfileFormProps {
  onSaved?: (store: StoreProfile) => void;
  hideIntro?: boolean;
}

export default function StoreProfileForm({
  onSaved,
  hideIntro = false,
}: StoreProfileFormProps) {
  const tenantSlug = useOptionalStoreSession()?.tenantSlug;
  const publicSiteUrl = (
    config.publicSiteUrl || window.location.origin
  ).replace(/\/+$/, "");
  const [form, dispatchForm] = useStoreProfileDraft();
  const [profileTab, setProfileTab] = useState<"details" | "areas">("details");
  const [saving, setSaving] = useState(false);
  const [savingAreas, setSavingAreas] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [areaRemovalWarning, setAreaRemovalWarning] = useState<{
    areas: StoreArea[];
    productCount: number;
  } | null>(null);
  const [pendingSave, setPendingSave] = useState<{
    areaSlugs: string[];
    saveAreas: boolean;
  } | null>(null);
  const [feeDialogOpen, setFeeDialogOpen] = useState(false);
  const [renewingListing, setRenewingListing] = useState(false);
  const data = useStoreProfileDataState(
    dispatchForm,
    setError,
    form.locationCountry,
  );
  const presentation = useStoreProfilePresentation({
    form,
    store: data.store,
    tenantSlug,
    shareToken: data.shareToken,
    publicSiteUrl,
  });
  const qr = useStoreProfileQrCode(presentation.storeLink);
  const dirty = useStoreProfileDirtyState(form, data.loading, data.store);
  const actions = useStoreProfileActions({
    areas: data.areas,
    form,
    store: data.store,
    tenantSlug,
    savedAreaSlugs: data.savedAreaSlugs,
    products: data.products,
    needsPublicationFee: presentation.needsPublicationFee,
    setSaving,
    setSavingAreas,
    setSavedAreaSlugs: data.setSavedAreaSlugs,
    setError,
    setSuccess,
    updateProfileCache: data.updateProfileCache,
    setStore: data.setStore,
    setShareToken: data.setShareToken,
    onSaved,
    setProfileTab,
    setPendingSave,
    setFeeDialogOpen,
    setAreaRemovalWarning,
    renewingListing,
    pendingSave,
    setRenewingListing,
  });

  if (data.loading) return <PanelSkeleton rows={8} />;

  const setField =
    (field: keyof StoreProfileDraft) =>
    (event: { target: { value: unknown } }) =>
      dispatchForm({ type: "field", field, value: event.target.value });
  const setValue = (field: "logoUrl" | "bannerUrl") => (value: string) =>
    dispatchForm({ type: "field", field, value });

  return (
    <StoreProfileFormView
      props={{
        hideIntro,
        dirty,
        store: data.store,
        renewalDue: presentation.renewalDue,
        openRenewal: actions.openRenewal,
        paidUntil: presentation.paidUntil,
        formatFeeDate,
        lapsedListing: presentation.lapsedListing,
        uploadPresetConfigured: Boolean(UPLOAD_PRESET),
        profileTab,
        setProfileTab,
        handleSubmit: actions.handleSubmit,
        form,
        setField,
        setValue,
        locationStates: data.locationStates,
        areas: data.areas,
        dispatchForm,
        handleSaveAreas: actions.handleSaveAreas,
        savingAreas,
        saving,
        areaRemovalWarning,
        setAreaRemovalWarning,
        supportedCountries: SUPPORTED_COUNTRIES,
        getCountryName,
        visibilityHint: presentation.visibilityHint,
        storeLink: presentation.storeLink,
        showQrCode: qr.showQrCode,
        error,
        success,
        awaitingReview: presentation.awaitingReview,
        dialogs: {
          feeDialogOpen,
          setFeeDialogOpen,
          handlePublicationPaid: actions.handlePublicationPaid,
          renewingListing,
          setRenewingListing,
          relistsLapsed: presentation.relistsLapsed,
          qrDialogOpen: qr.qrDialogOpen,
          setQrDialogOpen: qr.setQrDialogOpen,
          qrIsPublic: presentation.qrIsPublic,
          qrGenerating: qr.qrGenerating,
          qrError: qr.qrError,
          qrCodeUrl: qr.qrCodeUrl,
        },
      }}
    />
  );
}
