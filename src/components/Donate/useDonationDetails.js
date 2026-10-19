import { useEffect, useMemo, useState } from "react";
import i18n from "../../i18n";
import { detectCountry } from "../../lib/detectCountry";
import {
  SUPPORTED_COUNTRIES,
  getStatesOfCountry,
  getCitiesOfState,
  loadDeliveryLocations,
} from "../../lib/deliveryLocations";

/** @typedef {{name: string, email: string, phone: string, province: string, city: string, address: string}} Customer */

const EMPTY_CUSTOMER = {
  name: "",
  email: "",
  phone: "",
  province: "",
  city: "",
  address: "",
};

/** @param {{step: string, detailsStep: string, open: boolean}} options */
export default function useDonationDetails({ step, detailsStep, open }) {
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [customer, setCustomer] = useState(
    /** @type {Customer} */ (EMPTY_CUSTOMER),
  );
  const [detectedCountry, setDetectedCountry] = useState(
    /** @type {string|undefined} */ (undefined),
  );
  const [locationData, setLocationData] = useState(
    /** @type {Awaited<ReturnType<typeof loadDeliveryLocations>>|null} */ (
      null
    ),
  );
  const [locationsFailed, setLocationsFailed] = useState(false);
  const countryEligible =
    detectedCountry === undefined
      ? null
      : SUPPORTED_COUNTRIES.includes(detectedCountry);
  const provinces = useMemo(
    () =>
      countryEligible && locationData ? getStatesOfCountry(locationData) : [],
    [countryEligible, locationData],
  );
  const cities = useMemo(
    () =>
      countryEligible && detectedCountry && locationData && customer.province
        ? getCitiesOfState(locationData, detectedCountry, customer.province)
        : [],
    [countryEligible, customer.province, detectedCountry, locationData],
  );

  useEffect(() => {
    if (step !== detailsStep || detectedCountry !== undefined) return;
    let cancelled = false;
    detectCountry().then((code) => {
      if (!cancelled) setDetectedCountry(code.toUpperCase());
    });
    return () => {
      cancelled = true;
    };
  }, [step, detailsStep, detectedCountry]);

  useEffect(() => {
    if (!open || !countryEligible || !detectedCountry || locationData)
      return undefined;
    let alive = true;
    setLocationsFailed(false);
    loadDeliveryLocations(detectedCountry)
      .then((data) => {
        if (alive) setLocationData(data);
      })
      .catch(() => {
        if (alive) setLocationsFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [open, countryEligible, detectedCountry, locationData]);

  const validateForm = () => {
    if (!countryEligible) return i18n.t("donate.errors.notDelivering");
    if (!customer.name.trim()) return i18n.t("donate.errors.nameRequired");
    if (!customer.email.trim()) return i18n.t("donate.errors.emailRequired");
    if (!customer.phone.trim()) return i18n.t("donate.errors.phoneRequired");
    if (!customer.province.trim())
      return i18n.t("donate.errors.provinceRequired");
    if (!customer.city.trim()) return i18n.t("donate.errors.cityRequired");
    if (!customer.address.trim())
      return i18n.t("donate.errors.addressRequired");
    if (!consentAccepted) return i18n.t("donate.errors.consentRequired");
    return null;
  };

  const resetDetails = () => {
    setConsentAccepted(false);
    setCustomer(EMPTY_CUSTOMER);
    setDetectedCountry(undefined);
  };

  return {
    consentAccepted,
    setConsentAccepted,
    customer,
    setCustomer,
    detectedCountry,
    countryEligible,
    locationsFailed,
    provinces,
    cities,
    validateForm,
    resetDetails,
  };
}
