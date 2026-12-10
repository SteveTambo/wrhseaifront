import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
import i18n from "../../i18n";
import { fetchConsumerDeliveryDetails } from "../../api/accountApi";
import { readEvmAttempt } from "../../lib/evmPending";
import { detectCountry } from "../../lib/detectCountry";
import {
  SUPPORTED_COUNTRIES,
  getStatesOfCountry,
  getCitiesOfState,
  loadDeliveryLocations,
  type DeliveryLocationsData,
} from "../../lib/deliveryLocations";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
type Customer = {
  name: string;
  email: string;
  phone: string;
  province: string;
  city: string;
  address: string;
};

type RecoveredCustomer = Customer & { country?: string };
type MutableValue<T> = { current: T };

function recoveredCheckoutCustomer(): RecoveredCustomer {
  const value = readEvmAttempt()?.request.customer;
  if (!value || typeof value !== "object" || Array.isArray(value))
    return {
      name: "",
      email: "",
      phone: "",
      province: "",
      city: "",
      address: "",
    };
  const recovered = value as Record<string, unknown>;
  return {
    name: typeof recovered.name === "string" ? recovered.name : "",
    email: typeof recovered.email === "string" ? recovered.email : "",
    phone: typeof recovered.phone === "string" ? recovered.phone : "",
    province: typeof recovered.province === "string" ? recovered.province : "",
    city: typeof recovered.city === "string" ? recovered.city : "",
    address: typeof recovered.address === "string" ? recovered.address : "",
    ...(typeof recovered.country === "string"
      ? { country: recovered.country }
      : {}),
  };
}

function useSavedConsumerDeliveryProfile({
  consumerAccountId,
  cinemaAttendance,
  foodOrder,
  open,
  step,
  detailsStep,
  customerEdited,
  preferredCountry,
  profileLoadedFor,
  setCustomerState,
  setDetectedCountry,
  setDeliveryProfileLoadError,
  setDeliveryProfileLoading,
  setDeliveryProfileAutofilled,
}: {
  consumerAccountId: string | null;
  cinemaAttendance: boolean;
  foodOrder: boolean;
  open: boolean;
  step: string;
  detailsStep: string;
  customerEdited: MutableValue<boolean>;
  preferredCountry: MutableValue<string | undefined>;
  profileLoadedFor: MutableValue<string | null>;
  setCustomerState: Dispatch<SetStateAction<Customer>>;
  setDetectedCountry: Dispatch<SetStateAction<string | undefined>>;
  setDeliveryProfileLoadError: Dispatch<SetStateAction<boolean>>;
  setDeliveryProfileLoading: Dispatch<SetStateAction<boolean>>;
  setDeliveryProfileAutofilled: Dispatch<SetStateAction<boolean>>;
}) {
  useEffect(() => {
    if (
      !consumerAccountId ||
      !open ||
      step !== detailsStep ||
      profileLoadedFor.current === consumerAccountId
    )
      return;
    const controller = new AbortController();
    setDeliveryProfileLoadError(false);
    setDeliveryProfileLoading(true);
    setDeliveryProfileAutofilled(false);
    fetchConsumerDeliveryDetails({ signal: controller.signal })
      .then((profile) => {
        if (controller.signal.aborted) return;
        profileLoadedFor.current = consumerAccountId;
        if (profile.autofillCheckouts === false) return;
        const contactOnly = cinemaAttendance || foodOrder;
        if (!contactOnly && profile.country) {
          preferredCountry.current =
            preferredCountry.current || profile.country;
          setDetectedCountry(preferredCountry.current);
        }
        if (customerEdited.current) return;
        const valuesToAutofill = contactOnly
          ? [profile.name, profile.email, profile.phone]
          : [
              profile.name,
              profile.email,
              profile.phone,
              profile.address,
              profile.city,
              profile.province,
            ];
        setCustomerState((current) => ({
          name: current.name || profile.name,
          email: current.email || profile.email,
          phone: current.phone || profile.phone,
          address: current.address || (contactOnly ? "" : profile.address),
          city: current.city || (contactOnly ? "" : profile.city),
          province: current.province || (contactOnly ? "" : profile.province),
        }));
        setDeliveryProfileAutofilled(
          valuesToAutofill.some((value) => Boolean(value.trim())),
        );
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          console.error("Could not load saved checkout details:", error);
          setDeliveryProfileLoadError(true);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setDeliveryProfileLoading(false);
      });
    return () => controller.abort();
  }, [
    cinemaAttendance,
    consumerAccountId,
    customerEdited,
    detailsStep,
    foodOrder,
    open,
    preferredCountry,
    profileLoadedFor,
    setCustomerState,
    setDeliveryProfileLoadError,
    setDeliveryProfileLoading,
    setDeliveryProfileAutofilled,
    setDetectedCountry,
    step,
  ]);
}

function useDeliveryLocations({
  consumerAccountId,
  open,
  countryEligible,
  detectedCountry,
  cinemaAttendance,
  foodOrder,
}: {
  consumerAccountId: string | null;
  open: boolean;
  countryEligible: boolean | null;
  detectedCountry: string | undefined;
  cinemaAttendance: boolean;
  foodOrder: boolean;
}) {
  const [locationData, setLocationData] = useState<{
    country: string;
    data: DeliveryLocationsData;
  } | null>(null);
  const [locationsFailed, setLocationsFailed] = useState(false);
  const previousAccount = useRef(consumerAccountId);

  useEffect(() => {
    if (previousAccount.current === consumerAccountId) return;
    previousAccount.current = consumerAccountId;
    setLocationData(null);
  }, [consumerAccountId]);

  useEffect(() => {
    if (
      cinemaAttendance ||
      foodOrder ||
      !open ||
      !countryEligible ||
      !detectedCountry ||
      locationData?.country === detectedCountry
    )
      return undefined;
    let alive = true;
    setLocationsFailed(false);
    loadDeliveryLocations(detectedCountry)
      .then((data) => {
        if (alive) setLocationData({ country: detectedCountry, data });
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
    locationData?.country,
    cinemaAttendance,
    foodOrder,
  ]);

  return { locationData, locationsFailed };
}

/** @param {{ step: string, detailsStep: string, open: boolean, cinemaAttendance: boolean, foodOrder: boolean }} options */
export default function useDeliveryForm({
  step,
  detailsStep,
  open,
  cinemaAttendance,
  foodOrder,
  consumerAccountId = null,
}: {
  step: string;
  detailsStep: string;
  open: boolean;
  cinemaAttendance: boolean;
  foodOrder: boolean;
  consumerAccountId?: string | null;
}) {
  const recoveredCustomer = useRef(recoveredCheckoutCustomer());
  const [customer, setCustomerState] = useState<Customer>(
    recoveredCustomer.current,
  );
  const customerEdited = useRef(false);
  const setCustomer = useCallback<Dispatch<SetStateAction<Customer>>>(
    (update) => {
      customerEdited.current = true;
      setCustomerState(update);
    },
    [],
  );
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [detectedCountry, setDetectedCountry] = useState<string | undefined>(
    undefined,
  );
  const preferredCountry = useRef<string | undefined>(
    recoveredCustomer.current.country?.toUpperCase(),
  );
  const profileLoadedFor = useRef<string | null>(null);
  const activeAccount = useRef<string | null>(consumerAccountId);
  const [deliveryProfileLoadError, setDeliveryProfileLoadError] =
    useState(false);
  const [deliveryProfileLoading, setDeliveryProfileLoading] = useState(false);
  const [deliveryProfileAutofilled, setDeliveryProfileAutofilled] =
    useState(false);

  useEffect(() => {
    if (activeAccount.current === consumerAccountId) return;
    activeAccount.current = consumerAccountId;
    profileLoadedFor.current = null;
    recoveredCustomer.current = recoveredCheckoutCustomer();
    preferredCountry.current = recoveredCustomer.current.country?.toUpperCase();
    customerEdited.current = false;
    setCustomerState(recoveredCustomer.current);
    setDetectedCountry(undefined);
    setDeliveryProfileLoadError(false);
    setDeliveryProfileLoading(false);
    setDeliveryProfileAutofilled(false);
  }, [consumerAccountId]);

  useEffect(() => {
    if (open && step === detailsStep) return;
    setDeliveryProfileLoading(false);
    setDeliveryProfileAutofilled(false);
  }, [detailsStep, open, step]);

  useEffect(() => {
    if (step !== detailsStep || detectedCountry !== undefined) return;
    let cancelled = false;
    detectCountry().then((code) => {
      if (!cancelled)
        setDetectedCountry(preferredCountry.current || code.toUpperCase());
    });
    return () => {
      cancelled = true;
    };
  }, [step, detailsStep, detectedCountry]);

  useSavedConsumerDeliveryProfile({
    consumerAccountId,
    cinemaAttendance,
    foodOrder,
    open,
    step,
    detailsStep,
    customerEdited,
    preferredCountry,
    profileLoadedFor,
    setCustomerState,
    setDetectedCountry,
    setDeliveryProfileLoadError,
    setDeliveryProfileLoading,
    setDeliveryProfileAutofilled,
  });

  const countryEligible =
    detectedCountry === undefined
      ? null
      : foodOrder || SUPPORTED_COUNTRIES.includes(detectedCountry);
  const { locationData, locationsFailed } = useDeliveryLocations({
    consumerAccountId,
    open,
    countryEligible,
    detectedCountry,
    cinemaAttendance,
    foodOrder,
  });

  const provinces = useMemo(
    () =>
      countryEligible && locationData?.country === detectedCountry
        ? getStatesOfCountry(locationData?.data)
        : [],
    [countryEligible, detectedCountry, locationData],
  );
  const cities = useMemo(
    () =>
      countryEligible &&
      detectedCountry &&
      locationData?.country === detectedCountry &&
      customer.province
        ? getCitiesOfState(
            locationData?.data,
            detectedCountry,
            customer.province,
          )
        : [],
    [countryEligible, detectedCountry, customer.province, locationData],
  );
  // No contact or delivery detail is mandatory for any payment: the buyer
  // chooses what to share, and the checkout never forces data collection.
  // Only an email that was typed has to look like one.
  const missingFields: Array<[string, string]> = [];
  const badEmail =
    Boolean(customer.email.trim()) &&
    !EMAIL_PATTERN.test(customer.email.trim());
  const [attemptedPay, setAttemptedPay] = useState(false);
  const invalidFields = attemptedPay && badEmail ? ["email"] : [];
  const validateForm = () => {
    if (!foodOrder && !countryEligible)
      return i18n.t("ui.useDeliveryForm.wrhseDoesNotCurrentlyDeliver");
    if (badEmail) return i18n.t("ui.useDeliveryForm.enterValidEmail");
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
    deliveryProfileLoadError,
    deliveryProfileLoading,
    deliveryProfileAutofilled,
    provinces,
    cities,
    invalidFields,
    missingFields,
    setAttemptedPay,
    validateForm,
  };
}
