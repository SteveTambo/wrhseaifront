// @ts-nocheck
import React, { useEffect, useMemo, useState } from "react";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import useBackButton from "../../hooks/useBackButton";
import { useSelector } from "react-redux";
import { selectWalletAddress } from "../../redux/walletSlice";
import useDonationPayment from "../../hooks/payment/useDonationPayment";
import CartScanStep from "../Cart/CartScanStep";
import { DonationAmountStep, DonationDetailsStep } from "./DonationSteps";
import { DonationSuccessStep } from "./DonationSuccessStep";
import DonationDialog from "./DonationDialog";
import { detectCountry } from "../../lib/detectCountry";
import {
  SUPPORTED_COUNTRIES,
  getStatesOfCountry,
  getCitiesOfState,
  loadDeliveryLocations,
} from "../../lib/deliveryLocations";
import "./Donate.scss";

const STEP = {
  AMOUNT: "AMOUNT",
  DETAILS: "DETAILS",
  SUCCESS: "SUCCESS",
  SCAN: "SCAN",
};

// Store donation checkout. Separate from Cart (no items, delivery or
// tickets) but uses the same dialog and payment flow. The API resolves the
// tenant from storeId for { type: "donation" } payloads.
const Donate = ({ store }) => {
  const walletAddress = useSelector(selectWalletAddress);
  const [paymentMode, setPaymentMode] = useState("wallet");
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(STEP.AMOUNT);
  const [amount, setAmount] = useState("10");
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [customer, setCustomer] = useState({
    name: "",
    email: "",
    phone: "",
    province: "",
    city: "",
    address: "",
  });
  const [detectedCountry, setDetectedCountry] = useState(undefined);
  const [locationData, setLocationData] = useState(null);
  const [locationsFailed, setLocationsFailed] = useState(false);

  const parsedAmount = Number(amount);
  const amountValid = Number.isFinite(parsedAmount) && parsedAmount > 0;
  const countryEligible =
    detectedCountry === undefined
      ? null
      : SUPPORTED_COUNTRIES.includes(detectedCountry);
  const provinces = useMemo(
    () =>
      countryEligible && locationData
        ? getStatesOfCountry(locationData, detectedCountry)
        : [],
    [countryEligible, detectedCountry, locationData],
  );
  const cities = useMemo(
    () =>
      countryEligible && locationData && customer.province
        ? getCitiesOfState(locationData, detectedCountry, customer.province)
        : [],
    [countryEligible, customer.province, detectedCountry, locationData],
  );

  useEffect(() => {
    if (step !== STEP.DETAILS || detectedCountry !== undefined) return;
    let cancelled = false;
    detectCountry().then((code) => {
      if (!cancelled) setDetectedCountry(code.toUpperCase());
    });
    return () => {
      cancelled = true;
    };
  }, [step, detectedCountry]);

  useEffect(() => {
    if (!open || !countryEligible || locationData) return undefined;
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

  const handleOpen = () => {
    setPaymentMode(walletAddress ? "wallet" : "scan");
    setOpen(true);
  };

  const handleClose = () => {
    // Escape, backdrop and Android back all land here. Closing mid-payment
    // reset the flow while the wallet was still signing, and closing while
    // the paid donation is being recorded dropped its retry.
    if (finalizing || (loading && step !== STEP.SCAN)) return;
    cancelScan?.();
    setOpen(false);
    setStep(STEP.AMOUNT);
    setAmount("10");
    resetPayment();
    setConsentAccepted(false);
    setCustomer({
      name: "",
      email: "",
      phone: "",
      province: "",
      city: "",
      address: "",
    });
    setDetectedCountry(undefined);
  };

  const validateForm = () => {
    if (!countryEligible)
      return "WRHSE does not currently deliver to your location.";
    if (!customer.name.trim()) return "Full name is required.";
    if (!customer.email.trim()) return "Email is required.";
    if (!customer.phone.trim()) return "Phone number is required.";
    if (!customer.province.trim()) return "Province/State is required.";
    if (!customer.city.trim()) return "City is required.";
    if (!customer.address.trim()) return "Street address is required.";
    if (!consentAccepted)
      return "Please confirm you understand the donation is final before continuing.";
    return null;
  };

  const {
    loading,
    error,
    txSignature,
    paidAmount,
    pendingRecord,
    finalizing,
    pay,
    recordDonation,
    reset: resetPayment,
    scan,
    scanWaiting,
    scanPay,
    newScan,
    cancelScan,
    resumeScan,
  } = useDonationPayment({
    store,
    open,
    amount: parsedAmount,
    customer,
    detectedCountry,
    validateForm: () =>
      !amountValid ? "Enter a valid donation amount." : validateForm(),
  });

  useEffect(() => {
    if (!open) return;
    if (txSignature) setStep(STEP.SUCCESS);
    else if (scan) setStep(STEP.SCAN);
    // A code that is gone and not replaced (its replacement could not be
    // prepared) must not leave the dialog on a step with nothing to show: back
    // to the details, where the error is.
    else if (step === STEP.SCAN && !loading) setStep(STEP.DETAILS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, txSignature, scan, loading]);

  // Without this, Android back navigated the store page away mid-payment.
  useBackButton(open, handleClose);

  const handlePayment = async () => {
    if (paymentMode === "scan") {
      await scanPay();
      return;
    }
    const paid = await pay(walletAddress);
    if (paid) setStep(STEP.SUCCESS);
  };

  return (
    <>
      <button type="button" className="donateTrigger" onClick={handleOpen}>
        <FavoriteBorderIcon fontSize="inherit" /> Donate
      </button>

      <DonationDialog
        open={open}
        onClose={step === STEP.SUCCESS ? undefined : handleClose}
      >
        {step === STEP.AMOUNT && (
          <DonationAmountStep
            storeName={store?.name}
            error={error}
            paymentMode={paymentMode}
            setPaymentMode={setPaymentMode}
            loading={loading}
            amount={amount}
            setAmount={setAmount}
            parsedAmount={parsedAmount}
            amountValid={amountValid}
            setStep={setStep}
            onClose={handleClose}
          />
        )}
        {step === STEP.DETAILS && (
          <DonationDetailsStep
            error={error}
            parsedAmount={parsedAmount}
            countryEligible={countryEligible}
            locationsFailed={locationsFailed}
            provinces={provinces}
            cities={cities}
            customer={customer}
            setCustomer={setCustomer}
            loading={loading}
            consentAccepted={consentAccepted}
            setConsentAccepted={setConsentAccepted}
            setStep={setStep}
            paymentMode={paymentMode}
            walletAddress={walletAddress}
            pendingRecord={pendingRecord}
            handlePayment={handlePayment}
            recordDonation={recordDonation}
          />
        )}
        {step === STEP.SCAN && scan && (
          <CartScanStep
            scan={scan}
            waiting={scanWaiting}
            loading={loading}
            error={error}
            onClose={handleClose}
            onNewCode={newScan}
            onRecheck={resumeScan}
            confirmationText="Keep this tab open. Your donation confirmation appears here."
          />
        )}
        {step === STEP.SUCCESS && (
          <DonationSuccessStep
            finalizing={finalizing}
            paidAmount={paidAmount}
            parsedAmount={parsedAmount}
            storeName={store?.name}
            pendingRecord={pendingRecord}
            error={error}
            recordDonation={recordDonation}
            txSignature={txSignature}
            onClose={handleClose}
          />
        )}{" "}
      </DonationDialog>
    </>
  );
};

export default Donate;
