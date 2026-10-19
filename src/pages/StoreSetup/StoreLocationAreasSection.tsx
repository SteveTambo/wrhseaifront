import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import ExploreOutlinedIcon from "@mui/icons-material/ExploreOutlined";
import type { Dispatch } from "react";
import {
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
import SharedDialog from "../../components/SharedDialog/SharedDialog";
import type { Area } from "../../api/marketplaceApi";
import type { StoreProfile } from "../../api/storeProfileApi";
import type {
  StoreProfileAction,
  StoreProfileDraft,
} from "./useStoreProfileDraft";

interface StoreLocationAreasSectionProps {
  profileTab: "details" | "areas";
  form: StoreProfileDraft;
  dispatchForm: Dispatch<StoreProfileAction>;
  locationStates: Array<{ isoCode: string; name: string; cities?: string[] }>;
  areas: Area[];
  store: StoreProfile | null;
  handleSaveAreas: () => void;
  savingAreas: boolean;
  saving: boolean;
  areaRemovalWarning: {
    productCount: number;
    areas: Area[];
  } | null;
  setAreaRemovalWarning: (
    warning: StoreLocationAreasSectionProps["areaRemovalWarning"],
  ) => void;
  supportedCountries: string[];
  getCountryName: (countryCode: string) => string;
}

type LocationProps = Pick<
  StoreLocationAreasSectionProps,
  | "form"
  | "dispatchForm"
  | "locationStates"
  | "supportedCountries"
  | "getCountryName"
>;

function StoreLocationCard({
  form,
  dispatchForm,
  locationStates,
  supportedCountries,
  getCountryName,
}: LocationProps) {
  const { t } = useTranslation();
  return (
    <div className="storeProfileCard">
      <div className="storeProfileCardHeading">
        <span className="storeEditorGraphic" aria-hidden="true">
          <LocationOnOutlinedIcon />
        </span>
        <span className="storeProfileEyebrow">
          {t("merchant.storeLocationAreasSection.t01Location")}
        </span>
        <h3 className="storeProfileSectionHeading">
          {t("merchant.storeLocationAreasSection.putYourStoreOnThe")}
        </h3>
        <p className="storeProfileSectionDescription">
          {t("merchant.storeLocationAreasSection.chooseTheCountryRegionAnd")}
        </p>
      </div>
      <div className="storeProfileLocationGrid">
        <FormControl fullWidth margin="normal">
          <InputLabel id="store-location-country-label">
            {t("merchant.storeLocationAreasSection.locationCountry")}
          </InputLabel>
          <Select
            labelId="store-location-country-label"
            label={t("merchant.storeLocationAreasSection.locationCountry")}
            value={form.locationCountry}
            onChange={(event) =>
              dispatchForm({
                type: "location-country",
                value: String(event.target.value),
              })
            }
          >
            <MenuItem value="">
              {t("merchant.storeLocationAreasSection.noMapLocation")}
            </MenuItem>
            {supportedCountries.map((code) => (
              <MenuItem key={code} value={code}>
                {getCountryName(code)}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <FormControl fullWidth margin="normal" disabled={!form.locationCountry}>
          <InputLabel id="store-location-region-label">
            {t("merchant.storeLocationAreasSection.stateOrRegion")}
          </InputLabel>
          <Select
            labelId="store-location-region-label"
            label={t("merchant.storeLocationAreasSection.stateOrRegion")}
            value={form.locationRegion}
            onChange={(event) =>
              dispatchForm({
                type: "location-region",
                value: String(event.target.value),
              })
            }
          >
            {locationStates.map((state) => (
              <MenuItem key={state.isoCode} value={state.isoCode}>
                {state.name}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <Autocomplete
          options={[
            ...new Set(
              [
                ...(form.locationRegion
                  ? locationStates.find(
                      (state) => state.isoCode === form.locationRegion,
                    )?.cities || []
                  : locationStates.flatMap((state) => state.cities || [])),
                form.locationCity,
              ].filter((city): city is string => Boolean(city)),
            ),
          ].sort((a, b) => a.localeCompare(b))}
          value={form.locationCity}
          onChange={(_, value) => {
            const matches = locationStates.filter((state) =>
              state.cities?.some((city) => city === value),
            );
            dispatchForm({
              type: "location-city",
              city: value || "",
              region: matches.length === 1 ? matches[0].isoCode : null,
            });
          }}
          onInputChange={(_, value) =>
            dispatchForm({ type: "field", field: "locationCity", value })
          }
          disabled={!form.locationCountry}
          renderInput={(params) => (
            <TextField
              {...params}
              label={t("merchant.storeLocationAreasSection.city")}
              margin="normal"
              helperText={t(
                "merchant.storeLocationAreasSection.chooseARegionToNarrow",
              )}
            />
          )}
        />
      </div>
      <div className="storeProfileNote">
        {t("merchant.storeLocationAreasSection.yourMapLocationShowsYour")}
      </div>
    </div>
  );
}

type AreaSelectionProps = Pick<
  StoreLocationAreasSectionProps,
  | "form"
  | "areas"
  | "store"
  | "handleSaveAreas"
  | "savingAreas"
  | "saving"
  | "dispatchForm"
>;

function StoreAreaSelectionCard({
  form,
  areas,
  store,
  handleSaveAreas,
  savingAreas,
  saving,
  dispatchForm,
}: AreaSelectionProps) {
  const { t } = useTranslation();
  return (
    <div className="storeProfileCard">
      <div className="storeProfileCardHeading">
        <span className="storeEditorGraphic" aria-hidden="true">
          <ExploreOutlinedIcon />
        </span>
        <span className="storeProfileEyebrow">
          {t("merchant.storeLocationAreasSection.t02MarketplaceAreas")}
        </span>
        <h3>{t("merchant.storeLocationAreasSection.findYourCommunity")}</h3>
        <p>
          {t(
            "merchant.storeLocationAreasSection.chooseTheMarketplaceAreasWhere",
          )}
        </p>
      </div>
      <div className="storeProfileAreaSummary">
        <span>
          {t("merchant.storeLocationAreasSection.marketplaceCoverage")}
        </span>
        <strong>
          {form.areaSlugs.length}{" "}
          {form.areaSlugs.length === 1 ? "area" : "areas"} selected
        </strong>
      </div>
      <FormControl fullWidth margin="normal" className="storeSetupAreasField">
        <InputLabel id="area-label">
          {t("merchant.storeLocationAreasSection.areas")}
        </InputLabel>
        <Select
          labelId="area-label"
          label={t("merchant.storeLocationAreasSection.areas")}
          multiple
          MenuProps={{
            PaperProps: { className: "storeSetupAreaMenu" },
            MenuListProps: { className: "storeSetupAreaMenuList" },
          }}
          value={form.areaSlugs}
          onChange={(event) => {
            const picked =
              typeof event.target.value === "string"
                ? event.target.value.split(",")
                : (event.target.value as string[]);
            dispatchForm({
              type: "area-slugs",
              value: areas
                .map((area) => area.slug)
                .filter((slug) => picked.includes(slug)),
            });
          }}
          renderValue={(selected) => {
            const selectedAreas = areas.filter((area) =>
              selected.includes(area.slug),
            );
            return (
              <span className="storeSetupAreaValue">
                {selectedAreas.length > 0 ? (
                  selectedAreas.map((area) => (
                    <Chip key={area.slug} label={area.name} size="small" />
                  ))
                ) : (
                  <span className="storeSetupAreaPlaceholder">
                    {t("merchant.storeLocationAreasSection.chooseAreas")}
                  </span>
                )}
              </span>
            );
          }}
        >
          <div className="storeSetupAreaMenuHeading">
            <strong>
              {t("merchant.storeLocationAreasSection.whereDoYouSell")}
            </strong>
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
            ? t("merchant.storeLocationAreasSection.pickEveryAreaYourStore")
            : t("merchant.storeLocationAreasSection.pickEveryAreaYourStore2")}
        </FormHelperText>
        {form.areaSlugs.includes("cinema") && (
          <FormHelperText>
            {t("merchant.storeLocationAreasSection.selectFoodAsWellTo")}
          </FormHelperText>
        )}
        {store && (
          <Button
            type="button"
            variant="outlined"
            onClick={handleSaveAreas}
            disabled={savingAreas || saving}
            sx={{ mt: 1, alignSelf: "flex-start" }}
          >
            {savingAreas ? (
              <CircularProgress
                size={20}
                aria-label={t("merchant.storeLocationAreasSection.savingAreas")}
              />
            ) : (
              "Save areas"
            )}
          </Button>
        )}
      </FormControl>
    </div>
  );
}

function AreaRemovalDialog({
  warning,
  onClose,
}: {
  warning: StoreLocationAreasSectionProps["areaRemovalWarning"];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  if (!warning) return null;
  return (
    <SharedDialog
      open
      onClose={onClose}
      aria-labelledby="area-removal-warning-title"
      slotProps={{ paper: { className: "reportModal" } }}
    >
      <div className="reportModalHeader">
        <div className="reportModalTitle">
          <span className="reportModalIcon">!</span>
          <h3 id="area-removal-warning-title">
            {t(
              "merchant.storeLocationAreasSection.archiveProductsBeforeRemovingThis",
            )}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t("merchant.storeLocationAreasSection.close")}
        >
          ×
        </button>
      </div>
      <p>
        {warning.productCount} product
        {warning.productCount === 1
          ? t("merchant.storeLocationAreasSection.is")
          : t("merchant.storeLocationAreasSection.sAre")}{" "}
        {t("merchant.storeLocationAreasSection.filedUnder")}{" "}
        {warning.areas.map((area) => area.name).join(", ")}
        {t("merchant.storeLocationAreasSection.youMustDeleteThoseProducts")}
      </p>
      <div className="reportModalButtons">
        <button type="button" className="reportCancelBtn" onClick={onClose}>
          {t("merchant.storeLocationAreasSection.close")}
        </button>
      </div>
    </SharedDialog>
  );
}

export default function StoreLocationAreasSection({
  profileTab,
  form,
  dispatchForm,
  locationStates,
  areas,
  store,
  handleSaveAreas,
  savingAreas,
  saving,
  areaRemovalWarning,
  setAreaRemovalWarning,
  supportedCountries,
  getCountryName,
}: StoreLocationAreasSectionProps) {
  return (
    <>
      <section
        className="storeProfileAreas"
        role="tabpanel"
        id="store-profile-areas"
        aria-labelledby="store-profile-areas-tab"
        hidden={profileTab !== "areas"}
      >
        <StoreLocationCard
          form={form}
          dispatchForm={dispatchForm}
          locationStates={locationStates}
          supportedCountries={supportedCountries}
          getCountryName={getCountryName}
        />
        <StoreAreaSelectionCard
          form={form}
          areas={areas}
          store={store}
          handleSaveAreas={handleSaveAreas}
          savingAreas={savingAreas}
          saving={saving}
          dispatchForm={dispatchForm}
        />
      </section>
      <AreaRemovalDialog
        warning={areaRemovalWarning}
        onClose={() => setAreaRemovalWarning(null)}
      />
    </>
  );
}
