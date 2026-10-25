import {
  Checkbox,
  FormControl,
  FormControlLabel,
  FormGroup,
  FormHelperText,
  InputLabel,
  MenuItem,
  Select,
  TextField,
} from "@mui/material";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import type { Area } from "../../api/marketplaceApi";
import type {
  StoreProfileDraft,
  StoreProfileAction,
} from "./useStoreProfileDraft";

interface StoreSetupQuickFieldsProps {
  form: StoreProfileDraft;
  setField: (
    field: keyof StoreProfileDraft,
  ) => (event: { target: { value: unknown } }) => void;
  dispatchForm: (action: StoreProfileAction) => void;
  areas: Area[];
  supportedCountries: string[];
  getCountryName: (code: string) => string;
}

export default function StoreSetupQuickFields({
  form,
  setField,
  dispatchForm,
  areas,
  supportedCountries,
  getCountryName,
}: StoreSetupQuickFieldsProps) {
  const { t } = useTranslation();

  const toggleArea = (slug: string, checked: boolean) => {
    const selected = new Set(form.areaSlugs);
    if (checked) selected.add(slug);
    else selected.delete(slug);
    dispatchForm({
      type: "area-slugs",
      value: areas
        .map((area) => area.slug)
        .filter((areaSlug) => selected.has(areaSlug)),
    });
  };

  return (
    <div className="storeSetupQuickFields">
      <TextField
        fullWidth
        label={t("merchant.storeProfileIdentitySection.storeName")}
        value={form.name}
        onChange={setField("name")}
        required
      />
      <fieldset className="storeSetupQuickAreas">
        <legend>{t("merchant.storeLocationAreasSection.areas")}</legend>
        <FormHelperText>
          {t("merchant.storeSetupLayoutView.selectMarketplaceAreas")}
        </FormHelperText>
        <FormGroup>
          {areas.map((area) => (
            <FormControlLabel
              key={area.id}
              label={area.name}
              control={
                <Checkbox
                  checked={form.areaSlugs.includes(area.slug)}
                  onChange={(event) =>
                    toggleArea(area.slug, event.target.checked)
                  }
                />
              }
            />
          ))}
        </FormGroup>
      </fieldset>
      <FormControl fullWidth>
        <InputLabel id="setup-shipping-label">
          {t("merchant.storeProfileDetailsSettings.shipping")}
        </InputLabel>
        <Select
          labelId="setup-shipping-label"
          label={t("merchant.storeProfileDetailsSettings.shipping")}
          value={form.shippingScope}
          onChange={(event) =>
            dispatchForm({
              type: "shipping-scope",
              value: String(event.target.value),
            })
          }
        >
          <MenuItem value="LOCAL">
            {t("merchant.storeProfileDetailsSettings.localOneCountryOnly")}
          </MenuItem>
          <MenuItem value="GLOBAL">
            {t("merchant.storeProfileDetailsSettings.globalAll")}{" "}
            {supportedCountries.length}{" "}
            {t("merchant.storeProfileDetailsSettings.countriesWrhseServes")}
          </MenuItem>
        </Select>
      </FormControl>
      {form.shippingScope === "LOCAL" && (
        <FormControl fullWidth>
          <InputLabel id="setup-shipping-country-label">
            {t("merchant.storeProfileDetailsSettings.country")}
          </InputLabel>
          <Select
            labelId="setup-shipping-country-label"
            label={t("merchant.storeProfileDetailsSettings.country")}
            value={form.country}
            onChange={setField("country")}
            required
          >
            {supportedCountries.map((code) => (
              <MenuItem key={code} value={code}>
                {getCountryName(code)}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      )}
      <p className="storeSetupQuickLater">
        {t("merchant.storeSetupLayoutView.addDetailsLater")}
      </p>
    </div>
  );
}
