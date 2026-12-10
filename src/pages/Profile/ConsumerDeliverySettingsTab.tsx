import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  CircularProgress,
  MenuItem,
  TextField,
  Typography,
} from "@mui/material";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import {
  fetchConsumerDeliveryDetails,
  saveConsumerDeliveryDetails,
  type ConsumerDeliveryDetails,
} from "../../api/accountApi";
import {
  getCitiesOfState,
  getCountryName,
  getStatesOfCountry,
  loadDeliveryLocations,
  SUPPORTED_COUNTRIES,
  type DeliveryLocationsData,
} from "../../lib/deliveryLocations";

const EMPTY_DETAILS: ConsumerDeliveryDetails = {
  name: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  province: "",
  country: "",
};
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function useDeliveryLocationOptions(country: string, province: string) {
  const [locations, setLocations] = useState<{
    country: string;
    data: DeliveryLocationsData;
  } | null>(null);
  const [locationsError, setLocationsError] = useState(false);

  useEffect(() => {
    if (!country) {
      setLocations(null);
      setLocationsError(false);
      return;
    }
    let active = true;
    setLocationsError(false);
    loadDeliveryLocations(country)
      .then((data) => {
        if (active) setLocations({ country, data });
      })
      .catch((locationError) => {
        console.error(
          "Could not load delivery settings locations:",
          locationError,
        );
        if (active) setLocationsError(true);
      });
    return () => {
      active = false;
    };
  }, [country]);

  const states = useMemo(
    () =>
      locations?.country === country ? getStatesOfCountry(locations.data) : [],
    [country, locations],
  );
  const cities = useMemo(
    () =>
      locations?.country === country && province
        ? getCitiesOfState(locations.data, country, province)
        : [],
    [country, locations, province],
  );
  return { states, cities, locationsError };
}

function DeliverySettingsLoadState({
  loading,
  onRetry,
}: {
  loading: boolean;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  if (loading) {
    return (
      <Box className="deliverySettingsPanel deliverySettingsLoading">
        <CircularProgress size={26} />
      </Box>
    );
  }
  return (
    <Box className="deliverySettingsPanel">
      <Alert severity="error" sx={{ mb: 2 }}>
        {t("profile.delivery.loadFailed")}
      </Alert>
      <Button variant="outlined" onClick={onRetry}>
        {t("profile.delivery.retry")}
      </Button>
    </Box>
  );
}

interface DeliverySettingsFormProps {
  details: ConsumerDeliveryDetails;
  states: ReturnType<typeof getStatesOfCountry>;
  cities: string[];
  saving: boolean;
  emailInvalid: boolean;
  onFieldChange: (field: keyof ConsumerDeliveryDetails, value: string) => void;
  onEmailChange: (value: string) => void;
  onCountryChange: (value: ConsumerDeliveryDetails["country"]) => void;
  onProvinceChange: (value: string) => void;
  onCityChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClear: () => void;
}

function DeliverySettingsForm({
  details,
  states,
  cities,
  saving,
  emailInvalid,
  onFieldChange,
  onEmailChange,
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
          disabled={saving || !Object.values(details).some(Boolean)}
          onClick={onClear}
        >
          {t("profile.delivery.clear")}
        </Button>
      </Box>
    </form>
  );
}

export default function ConsumerDeliverySettingsTab({
  defaultEmail = "",
}: {
  defaultEmail?: string;
}) {
  const { t } = useTranslation();
  const [details, setDetails] =
    useState<ConsumerDeliveryDetails>(EMPTY_DETAILS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [error, setError] = useState(false);
  const [saved, setSaved] = useState(false);
  const [emailInvalid, setEmailInvalid] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError(false);
    fetchConsumerDeliveryDetails({ signal: controller.signal })
      .then((profile) => {
        setDetails({
          ...profile,
          email: profile.email || defaultEmail,
        });
        setLoaded(true);
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoadError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [defaultEmail, loadAttempt]);

  const { states, cities, locationsError } = useDeliveryLocationOptions(
    details.country,
    details.province,
  );

  const updateField = (field: keyof ConsumerDeliveryDetails, value: string) =>
    setDetails((current) => ({ ...current, [field]: value }));

  const persist = async (value: ConsumerDeliveryDetails) => {
    setSaving(true);
    setError(false);
    setSaved(false);
    try {
      const result = await saveConsumerDeliveryDetails(value);
      setDetails(result);
      setLoaded(true);
      setSaved(true);
    } catch (saveError) {
      console.error("Could not save consumer delivery details:", saveError);
      setError(true);
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const invalidEmail =
      Boolean(details.email.trim()) &&
      !EMAIL_PATTERN.test(details.email.trim());
    setEmailInvalid(invalidEmail);
    if (invalidEmail) return;
    void persist(details);
  };

  const handleEmailChange = (value: string) => {
    updateField("email", value);
    if (EMAIL_PATTERN.test(value.trim())) setEmailInvalid(false);
  };
  const handleCountryChange = (country: ConsumerDeliveryDetails["country"]) => {
    setDetails((current) => ({
      ...current,
      country,
      province: "",
      city: "",
    }));
  };
  const handleProvinceChange = (province: string) => {
    setDetails((current) => ({ ...current, province, city: "" }));
  };
  const handleClear = () => {
    void persist(EMPTY_DETAILS);
  };

  if (loading || loadError || !loaded)
    return (
      <DeliverySettingsLoadState
        loading={loading}
        onRetry={() => setLoadAttempt((attempt) => attempt + 1)}
      />
    );

  return (
    <Box className="deliverySettingsPanel">
      <Typography variant="h6" className="deliverySettingsTitle">
        {t("profile.delivery.title")}
      </Typography>
      <Typography className="deliverySettingsIntro">
        {t("profile.delivery.subtitle")}
      </Typography>
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {t("profile.delivery.saveFailed")}
        </Alert>
      )}
      {saved && (
        <Alert severity="success" sx={{ mb: 2 }}>
          {t("profile.delivery.saved")}
        </Alert>
      )}
      {locationsError && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {t("profile.delivery.locationsFailed")}
        </Alert>
      )}
      <DeliverySettingsForm
        details={details}
        states={states}
        cities={cities}
        saving={saving}
        emailInvalid={emailInvalid}
        onFieldChange={updateField}
        onEmailChange={handleEmailChange}
        onCountryChange={handleCountryChange}
        onProvinceChange={handleProvinceChange}
        onCityChange={(city) => updateField("city", city)}
        onSubmit={handleSubmit}
        onClear={handleClear}
      />
    </Box>
  );
}
