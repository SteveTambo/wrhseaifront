import { Alert, Button, CircularProgress } from "@mui/material";
import StoreReviewStatus from "./StoreReviewStatus";
import StoreProfileDialogs from "./StoreProfileDialogs";
import StoreProfileIdentitySection from "./StoreProfileIdentitySection";
import StoreProfileStatusNotices from "./StoreProfileStatusNotices";
import StoreLocationAreasSection from "./StoreLocationAreasSection";
import StoreProfileDetailsSettings from "./StoreProfileDetailsSettings";
import UnsavedChangesGuard from "../../components/UnsavedChangesGuard/UnsavedChangesGuard";

/** @param {any} props */
export default function StoreProfileFormView({ props }) {
  const {
    hideIntro,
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
            {saving ? <CircularProgress size={22} /> : "Save changes"}
          </Button>
        )}
      </form>

      <StoreProfileDialogs props={dialogs} />
    </div>
  );
}
