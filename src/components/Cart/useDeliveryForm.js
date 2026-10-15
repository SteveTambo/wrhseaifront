import { useEffect, useMemo, useState } from "react";
import { readEvmAttempt } from "../../lib/evmPending";
import { detectCountry } from "../../lib/detectCountry";
import {
  SUPPORTED_COUNTRIES,
  getStatesOfCountry,
  getCitiesOfState,
  loadDeliveryLocations,
} from "../../lib/deliveryLocations";

const REQUIRED_CUSTOMER_FIELDS = [
  ["name", "Full name"],
  ["email", "Email"],
  ["phone", "Phone number"],
  ["province", "Province/State"],
  ["city", "City"],
  ["address", "Street address"],
];
/** @typedef {{ name:string, email:string, phone:string, province:string, city:string, address:string }} Customer */

/** @param {{ step: string, detailsStep: string, open: boolean, cinemaAttendance: boolean }} options */
export default function useDeliveryForm({
  step,
  detailsStep,
  open,
  cinemaAttendance,
}) {
  /** @type {[Customer, import("react").Dispatch<import("react").SetStateAction<Customer>>]} */
  const [customer, setCustomer] = useState(() => ({
    name: "",
    email: "",
    phone: "",
    province: "",
    city: "",
    address: "",
    .../** @type {Record<string, string>} */ (
      readEvmAttempt()?.request.customer || {}
    ),
  }));
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [detectedCountry, setDetectedCountry] = useState(
    /** @type {string|undefined} */ (undefined),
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

  const countryEligible =
    detectedCountry === undefined
      ? null
      : SUPPORTED_COUNTRIES.includes(detectedCountry);
  const [locationData, setLocationData] = useState(
    /** @type {{ states: Array<{ name: string, isoCode: string, cities?: string[] }> }|null} */ (
      null
    ),
  );
  const [locationsFailed, setLocationsFailed] = useState(false);
  useEffect(() => {
    if (
      cinemaAttendance ||
      !open ||
      !countryEligible ||
      !detectedCountry ||
      locationData
    )
      return undefined;
    let alive = true;
    setLocationsFailed(false);
    loadDeliveryLocations(detectedCountry)
      .then((data) => {
        if (alive) setLocationData(data);
      })
      .catch((err) => {
        console.error("Could not load delivery locations:", err);
        if (alive) setLocationsFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [open, countryEligible, detectedCountry, locationData, cinemaAttendance]);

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
    [countryEligible, detectedCountry, customer.province, locationData],
  );
  const missingFields = (
    cinemaAttendance
      ? REQUIRED_CUSTOMER_FIELDS.slice(0, 3)
      : REQUIRED_CUSTOMER_FIELDS
  ).filter(
    ([key]) =>
      !String(
        /** @type {Record<string,string>} */ (customer)[key] ?? "",
      ).trim(),
  );
  const [attemptedPay, setAttemptedPay] = useState(false);
  const invalidFields = attemptedPay ? missingFields.map(([key]) => key) : [];
  const validateForm = () => {
    if (!countryEligible)
      return "WRHSE does not currently deliver to your location.";
    if (missingFields.length)
      return `Please fill in: ${missingFields.map(([, label]) => label).join(", ")}.`;
    if (!consentAccepted)
      return "Please confirm you understand the payment is final before continuing.";
    return null;
  };

  return {
    customer,
    setCustomer,
    consentAccepted,
    setConsentAccepted,
    detectedCountry,
    countryEligible,
    locationsFailed,
    provinces,
    cities,
    invalidFields,
    missingFields,
    setAttemptedPay,
    validateForm,
  };
}
