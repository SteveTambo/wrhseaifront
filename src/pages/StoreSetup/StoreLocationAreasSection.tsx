import LocationOnOutlinedIcon from "@mui/icons-material/LocationOnOutlined";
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
    areas: Array<{ name: string }>;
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
  return (
    <div className="storeProfileCard">
      <div className="storeProfileCardHeading">
        <span className="storeEditorGraphic" aria-hidden="true">
          <LocationOnOutlinedIcon />
        </span>
        <span className="storeProfileEyebrow">01 / Location</span>
        <h3 className="storeProfileSectionHeading">
          Put your store on the map
        </h3>
        <p className="storeProfileSectionDescription">
          Choose the country, region, and city where your store is based. Buyers
          see the region-matched city on the map. Existing locations without a
          region remain available in the city directory.
        </p>
      </div>
      <div className="storeProfileLocationGrid">
        <FormControl fullWidth margin="normal">
          <InputLabel id="store-location-country-label">
            Location country
          </InputLabel>
          <Select
            labelId="store-location-country-label"
            label="Location country"
            value={form.locationCountry}
            onChange={(event) =>
              dispatchForm({
                type: "location-country",
                value: String(event.target.value),
              })
            }
          >
            <MenuItem value="">No map location</MenuItem>
            {supportedCountries.map((code) => (
              <MenuItem key={code} value={code}>
                {getCountryName(code)}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <FormControl fullWidth margin="normal" disabled={!form.locationCountry}>
          <InputLabel id="store-location-region-label">
            State or region
          </InputLabel>
          <Select
            labelId="store-location-region-label"
            label="State or region"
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
              label="City"
              margin="normal"
              helperText="Choose a region to narrow the city list, or select a city and we'll fill a unique region. Your exact address is never shown on the map."
            />
          )}
        />
      </div>
      <div className="storeProfileNote">
        Your map location shows your city only. Your exact address stays
        private.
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
  return (
    <div className="storeProfileCard">
      <div className="storeProfileCardHeading">
        <span className="storeEditorGraphic" aria-hidden="true">
          <ExploreOutlinedIcon />
        </span>
        <span className="storeProfileEyebrow">02 / Marketplace areas</span>
        <h3>Find your community</h3>
        <p>Choose the marketplace areas where your store sells.</p>
      </div>
      <div className="storeProfileAreaSummary">
        <span>Marketplace coverage</span>
        <strong>
          {form.areaSlugs.length}{" "}
          {form.areaSlugs.length === 1 ? "area" : "areas"} selected
        </strong>
      </div>
      <FormControl fullWidth margin="normal" className="storeSetupAreasField">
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
        {form.areaSlugs.includes("cinema") && (
          <FormHelperText>
            Select Food as well to offer snacks and drinks. Tickets and
            concessions use separate checkouts.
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
              <CircularProgress size={20} aria-label="Saving areas" />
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
            Archive products before removing this area
          </h3>
        </div>
        <button type="button" onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>
      <p>
        {warning.productCount} product
        {warning.productCount === 1 ? " is" : "s are"} filed under{" "}
        {warning.areas.map((area) => area.name).join(", ")}. You must delete
        those products first, then remove the area.
      </p>
      <div className="reportModalButtons">
        <button type="button" className="reportCancelBtn" onClick={onClose}>
          Close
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
