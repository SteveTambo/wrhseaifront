import { Alert, Button, CircularProgress } from "@mui/material";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import StoreReviewStatus from "./StoreReviewStatus";
import StoreProfileDialogs from "./StoreProfileDialogs";
import StoreProfileIdentitySection from "./StoreProfileIdentitySection";
import StoreProfileStatusNotices from "./StoreProfileStatusNotices";
import StoreLocationAreasSection from "./StoreLocationAreasSection";
import StoreProfileDetailsSettings from "./StoreProfileDetailsSettings";
import StoreSetupQuickFields from "./StoreSetupQuickFields";
import MerchantEmbedsPanel from "./MerchantEmbedsPanel";
import UnsavedChangesGuard from "../../components/UnsavedChangesGuard/UnsavedChangesGuard";
import type { FormEventHandler } from "react";
import type { StoreProfile } from "../../api/storeProfileApi";
import type { Area } from "../../api/marketplaceApi";
import type {
  StoreProfileAction,
  StoreProfileDraft,
} from "./useStoreProfileDraft";
import type { StoreArea } from "./storeProfileActionTypes";

interface StoreProfileFormViewProps {
  hideIntro: boolean;
  dirty: boolean;
  store: StoreProfile | null;
  renewalDue: boolean;
  openRenewal: () => void;
  paidUntil: string | null;
  formatFeeDate: (value: string | null | undefined) => string;
  lapsedListing: boolean;
  uploadPresetConfigured: boolean;
  profileTab: "details" | "areas";
  setProfileTab: (tab: "details" | "areas") => void;
  handleSubmit: FormEventHandler<HTMLFormElement>;
  form: StoreProfileDraft;
  setField: (
    field: keyof StoreProfileDraft,
  ) => (event: { target: { value: unknown } }) => void;
  setValue: (field: "logoUrl" | "bannerUrl") => (value: string) => void;
  locationStates: Array<{ isoCode: string; name: string; cities?: string[] }>;
  areas: Area[];
  dispatchForm: (action: StoreProfileAction) => void;
  handleSaveAreas: () => void;
  savingAreas: boolean;
  saving: boolean;
  areaRemovalWarning: {
    productCount: number;
    areas: StoreArea[];
  } | null;
  setAreaRemovalWarning: (
    warning: StoreProfileFormViewProps["areaRemovalWarning"],
  ) => void;
  supportedCountries: string[];
  getCountryName: (code: string) => string;
  visibilityHint: string;
  storeLink: { kind: "public" | "private"; url: string } | null;
  showQrCode: () => void;
  error: string | null;
  success: string | null;
  awaitingReview: boolean;
  dialogs: Parameters<typeof StoreProfileDialogs>[0]["props"];
}

function StoreProfileTabs({
  profileTab,
  setProfileTab,
}: Pick<StoreProfileFormViewProps, "profileTab" | "setProfileTab">) {
  const { t } = useTranslation();
  return (
    <div
      className="storeSetupSegmented storeProfileTabs"
      role="tablist"
      aria-label={t("merchant.storeProfileFormView.storeProfileSections")}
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
        {t("merchant.storeProfileFormView.storeDetails")}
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
        {t("merchant.storeProfileFormView.areas")}
      </button>
    </div>
  );
}

export default function StoreProfileFormView({
  props,
}: {
  props: StoreProfileFormViewProps;
}) {
  const { t } = useTranslation();
  if (props.hideIntro) return <StoreProfileQuickView props={props} />;
  const {
    dirty,
    store,
    renewalDue,
    openRenewal,
    paidUntil,
    formatFeeDate,
    lapsedListing,
    uploadPresetConfigured,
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
    supportedCountries,
    getCountryName,
    visibilityHint,
    storeLink,
    showQrCode,
    error,
    success,
    awaitingReview,
    dialogs,
  } = props;
  return (
    <>
      <div className="storeSetupPanel storeProfileEditor">
        <UnsavedChangesGuard dirty={dirty} />
        <h2 className="storeProfileTitle">
          {t("merchant.storeProfileFormView.storeProfile")}
        </h2>
        <p>{t("merchant.storeProfileFormView.thisIsHowYourStore")}</p>

        <StoreReviewStatus store={store} />

        <StoreProfileStatusNotices
          props={{
            renewalDue,
            openRenewal,
            paidUntil,
            formatFeeDate,
            lapsedListing,
            store,
            uploadPresetConfigured,
          }}
        />

        <StoreProfileTabs
          profileTab={profileTab}
          setProfileTab={setProfileTab}
        />

        <form onSubmit={handleSubmit} className="storeSetupForm" noValidate>
          <StoreProfileIdentitySection
            form={form}
            setField={setField}
            setValue={setValue}
            hidden={profileTab !== "details"}
          />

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
            supportedCountries={supportedCountries}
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
            supportedCountries={supportedCountries}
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
              {saving ? (
                <CircularProgress size={22} />
              ) : (
                t("merchant.storeProfileFormView.saveChanges")
              )}
            </Button>
          )}
        </form>
      </div>
      <MerchantEmbedsPanel store={store} />
      <StoreProfileDialogs props={dialogs} />
    </>
  );
}

function StoreProfileQuickView({
  props,
}: {
  props: StoreProfileFormViewProps;
}) {
  const { t } = useTranslation();
  const {
    dirty,
    handleSubmit,
    form,
    setField,
    areas,
    dispatchForm,
    saving,
    supportedCountries,
    getCountryName,
    error,
    success,
    dialogs,
  } = props;
  return (
    <div className="storeSetupPanel storeProfileEditor">
      <UnsavedChangesGuard dirty={dirty} />
      <form onSubmit={handleSubmit} className="storeSetupForm" noValidate>
        <StoreSetupQuickFields
          form={form}
          setField={setField}
          dispatchForm={dispatchForm}
          areas={areas}
          supportedCountries={supportedCountries}
          getCountryName={getCountryName}
        />
        {error && (
          <Alert severity="error" sx={{ mt: 2 }}>
            {error}
          </Alert>
        )}
        {success && (
          <Alert severity="success" sx={{ mt: 2 }}>
            {success}
          </Alert>
        )}
        <Button
          type="submit"
          className="storeProfileSave"
          variant="contained"
          sx={{ mt: 2 }}
          disabled={saving}
        >
          {saving ? (
            <CircularProgress size={22} />
          ) : (
            t("merchant.storeSetupLayoutView.createStore")
          )}
        </Button>
      </form>
      <StoreProfileDialogs props={dialogs} />
    </div>
  );
}
