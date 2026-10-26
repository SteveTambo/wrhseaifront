import { useEffect, useMemo, useState } from "react";
import i18n from "../../i18n";
import { readEvmAttempt } from "../../lib/evmPending";
import { detectCountry } from "../../lib/detectCountry";
import {
  SUPPORTED_COUNTRIES,
  getStatesOfCountry,
  getCitiesOfState,
  loadDeliveryLocations,
} from "../../lib/deliveryLocations";

const REQUIRED_CUSTOMER_FIELDS: Array<[string, string]> = [
  ["name", "Full name"],
  ["email", "Email"],
  ["phone", "Phone number"],
  ["province", "Province/State"],
  ["city", "City"],
  ["address", "Street address"],
];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
type Customer = {
  name: string;
  email: string;
  phone: string;
  province: string;
  city: string;
  address: string;
};

/** @param {{ step: string, detailsStep: string, open: boolean, cinemaAttendance: boolean, foodOrder: boolean }} options */
export default function useDeliveryForm({
  step,
  detailsStep,
  open,
  cinemaAttendance,
  foodOrder,
}: {
  step: string;
  detailsStep: string;
  open: boolean;
  cinemaAttendance: boolean;
  foodOrder: boolean;
}) {
  const [customer, setCustomer] = useState<Customer>(() => ({
    name: "",
    email: "",
    phone: "",
    province: "",
    city: "",
    address: "",
    ...(readEvmAttempt()?.request.customer || ({} as Record<string, string>)),
  }));
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [detectedCountry, setDetectedCountry] = useState<string | undefined>(
    undefined,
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
      : foodOrder || SUPPORTED_COUNTRIES.includes(detectedCountry);
  const [locationData, setLocationData] = useState<{
    states: Array<{ name: string; isoCode: string; cities?: string[] }>;
  } | null>(null);
  const [locationsFailed, setLocationsFailed] = useState(false);
  useEffect(() => {
    if (
      cinemaAttendance ||
      foodOrder ||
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
  }, [
    open,
    countryEligible,
    detectedCountry,
    locationData,
    cinemaAttendance,
    foodOrder,
  ]);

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
  // A food order is collected at the stall, so no contact detail is required;
  // the buyer may leave them all blank. Tickets still need the attendee's
  // contact details and a delivery needs the full address.
  const requiredFields = foodOrder
    ? []
    : cinemaAttendance
      ? REQUIRED_CUSTOMER_FIELDS.slice(0, 3)
      : REQUIRED_CUSTOMER_FIELDS;
  const missingFields = requiredFields.filter(
    ([key]) => !String((customer as Record<string, string>)[key] ?? "").trim(),
  );
  // An optional email still has to be an address if one is typed.
  const badOptionalEmail =
    foodOrder &&
    Boolean(customer.email.trim()) &&
    !EMAIL_PATTERN.test(customer.email.trim());
  const [attemptedPay, setAttemptedPay] = useState(false);
  const invalidFields = attemptedPay
    ? [
        ...missingFields.map(([key]) => key),
        ...(badOptionalEmail ? ["email"] : []),
      ]
    : [];
  const validateForm = () => {
    if (!foodOrder && !countryEligible)
      return i18n.t("ui.useDeliveryForm.wrhseDoesNotCurrentlyDeliver");
    if (missingFields.length)
      return i18n.t("ui.useDeliveryForm.pleaseFillIn", {
        fields: missingFields.map(([, label]) => label).join(", "),
      });
    if (badOptionalEmail) return i18n.t("ui.useDeliveryForm.enterValidEmail");
    if (!consentAccepted)
      return i18n.t("ui.useDeliveryForm.pleaseConfirmYouUnderstandThe");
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
