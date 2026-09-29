// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React from "react";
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

export default function StoreLocationAreasSection({
  profileTab,
  form,
  dispatchForm,
  locationCities,
  areas,
  store,
  handleSaveAreas,
  savingAreas,
  saving,
  areaRemovalWarning,
  setAreaRemovalWarning,
  supportedCountries,
  getCountryName,
}) {
  return (
    <>
      <section
        role="tabpanel"
        id="store-profile-areas"
        aria-labelledby="store-profile-areas-tab"
        hidden={profileTab !== "areas"}
      >
        <h3 className="storeProfileSectionHeading">Store location</h3>
        <p className="storeProfileSectionDescription">
          Choose the country and city where your store is based. Buyers see your
          city as one grouped map location.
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
              dispatchForm({
                type: "location-country",
                value: e.target.value,
              })
            }
          >
            {supportedCountries.map((code) => (
              <MenuItem key={code} value={code}>
                {getCountryName(code)}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <Autocomplete
          options={[
            ...new Set([...locationCities, form.locationCity].filter(Boolean)),
          ]}
          value={form.locationCity}
          onChange={(_, value) =>
            dispatchForm({
              type: "field",
              field: "locationCity",
              value: value || "",
            })
          }
          onInputChange={(_, value) =>
            dispatchForm({ type: "field", field: "locationCity", value })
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
            onChange={(e) => {
              // A string only when the browser autofills the field.
              const picked =
                typeof e.target.value === "string"
                  ? e.target.value.split(",")
                  : e.target.value;
              // Kept in the list's own order rather than click order, so
              // the primary area (the first) doesn't depend on click order.
              dispatchForm({
                type: "area-slugs",
                value: areas
                  .map((a) => a.slug)
                  .filter((slug) => picked.includes(slug)),
              });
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
            under {areaRemovalWarning.areas.map((area) => area.name).join(", ")}
            . You must delete those products first, then remove the area.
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
    </>
  );
}
