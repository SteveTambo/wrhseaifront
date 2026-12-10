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
  const [locations, setLocations] = useState<{
    country: string;
    data: DeliveryLocationsData;
  } | null>(null);
  const [locationsError, setLocationsError] = useState(false);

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

  useEffect(() => {
    if (!details.country) {
      setLocations(null);
      setLocationsError(false);
      return;
    }
    let active = true;
    setLocationsError(false);
    loadDeliveryLocations(details.country)
      .then((data) => {
        if (active) setLocations({ country: details.country, data });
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
  }, [details.country]);

  const states = useMemo(
    () =>
      locations?.country === details.country
        ? getStatesOfCountry(locations.data)
        : [],
    [details.country, locations],
  );
  const cities = useMemo(
    () =>
      locations?.country === details.country && details.province
        ? getCitiesOfState(locations.data, details.country, details.province)
        : [],
    [details.country, details.province, locations],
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

  if (loading) {
    return (
      <Box className="deliverySettingsPanel deliverySettingsLoading">
        <CircularProgress size={26} />
      </Box>
    );
  }

  if (loadError || !loaded) {
    return (
      <Box className="deliverySettingsPanel">
        <Alert severity="error" sx={{ mb: 2 }}>
          {t("profile.delivery.loadFailed")}
        </Alert>
        <Button
          variant="outlined"
          onClick={() => setLoadAttempt((attempt) => attempt + 1)}
        >
          {t("profile.delivery.retry")}
        </Button>
      </Box>
    );
  }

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
      <form className="deliverySettingsForm" onSubmit={handleSubmit} noValidate>
        <div className="deliverySettingsGrid">
          <TextField
            fullWidth
            label={t("profile.delivery.fullName")}
            value={details.name}
            onChange={(event) => updateField("name", event.target.value)}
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
            onChange={(event) => {
              updateField("email", event.target.value);
              if (EMAIL_PATTERN.test(event.target.value.trim()))
                setEmailInvalid(false);
            }}
            disabled={saving}
          />
          <TextField
            fullWidth
            label={t("profile.delivery.phone")}
            type="tel"
            autoComplete="tel"
            value={details.phone}
            onChange={(event) => updateField("phone", event.target.value)}
            disabled={saving}
          />
          <TextField
            select
            fullWidth
            label={t("profile.delivery.country")}
            value={details.country}
            onChange={(event) => {
              setDetails((current) => ({
                ...current,
                country: event.target
                  .value as ConsumerDeliveryDetails["country"],
                province: "",
                city: "",
              }));
            }}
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
            onChange={(event) => {
              setDetails((current) => ({
                ...current,
                province: event.target.value,
                city: "",
              }));
            }}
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
            onChange={(_event, city) => updateField("city", city || "")}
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
            onChange={(event) => updateField("address", event.target.value)}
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
            onClick={() => void persist(EMPTY_DETAILS)}
          >
            {t("profile.delivery.clear")}
          </Button>
        </Box>
      </form>
    </Box>
  );
}
