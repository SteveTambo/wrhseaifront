import type { FormEvent } from "react";
import {
  Autocomplete,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  FormControlLabel,
  MenuItem,
  TextField,
  Typography,
} from "@mui/material";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import type { ConsumerDeliveryDetails } from "../../api/accountApi";
import {
  getCountryName,
  getStatesOfCountry,
  SUPPORTED_COUNTRIES,
} from "../../lib/deliveryLocations";

export type DeliveryTextField = Exclude<
  keyof ConsumerDeliveryDetails,
  "autofillCheckouts"
>;

interface DeliverySettingsFormProps {
  details: ConsumerDeliveryDetails;
  states: ReturnType<typeof getStatesOfCountry>;
  cities: string[];
  saving: boolean;
  emailInvalid: boolean;
  onFieldChange: (field: DeliveryTextField, value: string) => void;
  onEmailChange: (value: string) => void;
  onAutofillChange: (value: boolean) => void;
  onCountryChange: (value: ConsumerDeliveryDetails["country"]) => void;
  onProvinceChange: (value: string) => void;
  onCityChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClear: () => void;
}

function AutofillCheckoutsControl({
  checked,
  disabled,
  onChange,
}: {
  checked: boolean;
  disabled: boolean;
  onChange: (value: boolean) => void;
}) {
  const { t } = useTranslation();
  return (
    <Box
      className={`deliveryAutofillOption${checked ? " deliveryAutofillOptionChecked" : ""}`}
    >
      <FormControlLabel
        className="deliveryAutofillControl"
        control={
          <Checkbox
            checked={checked}
            onChange={(event) => onChange(event.target.checked)}
            disabled={disabled}
            size="small"
          />
        }
        label={
          <Box className="deliveryAutofillCopy">
            <Typography
              className="deliveryAutofillTitle"
              variant="subtitle2"
              fontWeight={700}
            >
              {t("profile.delivery.autofillTitle")}
            </Typography>
            <Typography
              className="deliveryAutofillDescription"
              variant="body2"
              color="text.secondary"
            >
              {t("profile.delivery.autofillDescription")}
            </Typography>
          </Box>
        }
      />
    </Box>
  );
}

export default function ConsumerDeliverySettingsForm({
  details,
  states,
  cities,
  saving,
  emailInvalid,
  onFieldChange,
  onEmailChange,
  onAutofillChange,
  onCountryChange,
  onProvinceChange,
  onCityChange,
  onSubmit,
  onClear,
}: DeliverySettingsFormProps) {
  const { t } = useTranslation();
  return (
    <form className="deliverySettingsForm" onSubmit={onSubmit} noValidate>
      <div className="deliverySettingsGrid">
        <TextField
          fullWidth
          label={t("profile.delivery.fullName")}
          value={details.name}
          onChange={(event) => onFieldChange("name", event.target.value)}
          disabled={saving}
        />
        <TextField
          fullWidth
          label={t("profile.delivery.email")}
          type="email"
          error={emailInvalid}
          helperText={
            emailInvalid ? t("profile.delivery.invalidEmail") : undefined
          }
          value={details.email}
          onChange={(event) => onEmailChange(event.target.value)}
          disabled={saving}
        />
        <TextField
          fullWidth
          label={t("profile.delivery.phone")}
          type="tel"
          autoComplete="tel"
          value={details.phone}
          onChange={(event) => onFieldChange("phone", event.target.value)}
          disabled={saving}
        />
        <TextField
          select
          fullWidth
          label={t("profile.delivery.country")}
          value={details.country}
          onChange={(event) =>
            onCountryChange(
              event.target.value as ConsumerDeliveryDetails["country"],
            )
          }
          disabled={saving}
        >
          <MenuItem value="">{t("profile.delivery.chooseCountry")}</MenuItem>
          {SUPPORTED_COUNTRIES.map((country) => (
            <MenuItem key={country} value={country}>
              {getCountryName(country)}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          fullWidth
          label={t("profile.delivery.province")}
          value={details.province}
          onChange={(event) => onProvinceChange(event.target.value)}
          disabled={saving || !details.country || states.length === 0}
        >
          <MenuItem value="">{t("profile.delivery.chooseProvince")}</MenuItem>
          {states.map((state) => (
            <MenuItem key={state.isoCode} value={state.isoCode}>
              {state.name}
            </MenuItem>
          ))}
        </TextField>
        <Autocomplete
          options={cities}
          value={details.city || null}
          onChange={(_event, city) => onCityChange(city || "")}
          disabled={saving || !details.province}
          renderInput={(params) => (
            <TextField {...params} label={t("profile.delivery.city")} />
          )}
        />
        <TextField
          className="deliverySettingsAddress"
          fullWidth
          multiline
          minRows={2}
          label={t("profile.delivery.streetAddress")}
          autoComplete="street-address"
          value={details.address}
          onChange={(event) => onFieldChange("address", event.target.value)}
          disabled={saving}
        />
      </div>
      <AutofillCheckoutsControl
        checked={details.autofillCheckouts}
        disabled={saving}
        onChange={onAutofillChange}
      />
      <Box className="deliverySettingsActions">
        <Button
          type="submit"
          variant="contained"
          disabled={saving}
          startIcon={
            saving ? <CircularProgress size={18} color="inherit" /> : null
          }
        >
          {saving ? t("profile.delivery.saving") : t("profile.delivery.save")}
        </Button>
        <Button
          type="button"
          variant="outlined"
          disabled={
            saving ||
            !Object.entries(details).some(
              ([field, value]) =>
                field !== "autofillCheckouts" && Boolean(value),
            )
          }
          onClick={onClear}
        >
          {t("profile.delivery.clear")}
        </Button>
      </Box>
    </form>
  );
}
