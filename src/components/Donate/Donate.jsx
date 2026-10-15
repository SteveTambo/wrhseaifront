// @ts-nocheck
import React, { useEffect, useMemo, useState } from "react";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import CloseIcon from "@mui/icons-material/Close";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import {
  DialogContent,
  DialogActions,
  TextField,
  Button,
  CircularProgress,
  Alert,
  Box,
  Typography,
  Link,
  FormControl,
  FormControlLabel,
  Checkbox,
  InputLabel,
  Select,
  MenuItem,
  ToggleButton,
  ToggleButtonGroup,
  Autocomplete,
} from "@mui/material";
import useBackButton from "../../hooks/useBackButton";
import { useSelector } from "react-redux";
import { selectWalletAddress } from "../../redux/walletSlice";
import useDonationPayment from "../../hooks/payment/useDonationPayment";
import CartScanStep from "../Cart/CartScanStep";
import PaymentModeChoice from "../Cart/PaymentModeChoice";
import DonationDialog from "./DonationDialog";
import { detectCountry } from "../../lib/detectCountry";
import { buildSolscanTxUrl } from "../../lib/solanaCluster";
import { formatUsdc } from "../../lib/money";
import {
  SUPPORTED_COUNTRIES,
  getCountryName,
  getStatesOfCountry,
  getCitiesOfState,
  loadDeliveryLocations,
} from "../../lib/deliveryLocations";
import "./Donate.scss";

const PRESET_AMOUNTS = [5, 10, 25, 50];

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
          <>
            <div className="paymentDialogHeader">
              <Typography variant="h6" className="paymentDialogTitle">
                Donate to {store?.name}
              </Typography>
              <button
                type="button"
                className="paymentDialogClose"
                onClick={handleClose}
                aria-label="Close"
              >
                <CloseIcon fontSize="small" />
              </button>
            </div>
            <DialogContent className="paymentDialogContent" sx={{ pt: 0 }}>
              {error && (
                <Alert severity="error" sx={{ mb: 2 }}>
                  {error}
                </Alert>
              )}

              <PaymentModeChoice
                name="donation-payment-mode"
                value={paymentMode}
                onChange={setPaymentMode}
                disabled={loading}
              />
              <ToggleButtonGroup
                className="donateAmountPresets"
                exclusive
                value={
                  PRESET_AMOUNTS.includes(parsedAmount) ? parsedAmount : null
                }
                onChange={(_e, val) => val !== null && setAmount(String(val))}
              >
                {PRESET_AMOUNTS.map((a) => (
                  <ToggleButton key={a} value={a}>
                    ${a}
                  </ToggleButton>
                ))}
              </ToggleButtonGroup>

              <div className="donateCustomAmount">
                <span className="donateCustomAmountLabel">Custom amount</span>
                <TextField
                  className="modernField"
                  size="small"
                  fullWidth
                  label="Amount (USDC)"
                  type="number"
                  inputProps={{ min: 1, step: "0.01" }}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
            </DialogContent>
            <DialogActions className="paymentDialogActions">
              <Button className="paymentCancelBtn" onClick={handleClose}>
                Cancel
              </Button>
              <Button
                className="donate-pay-btn"
                disabled={!amountValid}
                onClick={() => setStep(STEP.DETAILS)}
              >
                Next
              </Button>
            </DialogActions>
          </>
        )}

        {step === STEP.DETAILS && (
          <>
            <div className="paymentDialogHeader">
              <button
                type="button"
                className="paymentDialogBack"
                onClick={() => setStep(STEP.AMOUNT)}
                disabled={loading}
                aria-label="Back"
              >
                <ArrowBackIcon fontSize="small" />
              </button>
              <Typography variant="h6" className="paymentDialogTitle">
                Confirm Donation
              </Typography>
            </div>
            <DialogContent className="paymentDialogContent" sx={{ pt: 0 }}>
              {error && (
                <Alert severity="error" sx={{ mb: 2 }}>
                  {error}
                </Alert>
              )}

              <Box className="orderSummaryCard">
                <div className="summaryRow summaryTotal">
                  <span>Donation amount</span>
                  <span>{formatUsdc(parsedAmount)} USDC</span>
                </div>
              </Box>

              {countryEligible === null ? (
                <Box sx={{ display: "flex", justifyContent: "center", py: 3 }}>
                  <CircularProgress size={24} />
                </Box>
              ) : countryEligible === false ? (
                <Alert severity="error" sx={{ mb: 1 }}>
                  WRHSE doesn&apos;t currently deliver to your location. We ship
                  to {SUPPORTED_COUNTRIES.map(getCountryName).join(", ")}.
                </Alert>
              ) : (
                <>
                  {locationsFailed && (
                    <Alert severity="error" sx={{ mb: 1 }}>
                      Couldn&apos;t load the delivery location list. Please
                      reopen the dialog and try again.
                    </Alert>
                  )}
                  <div className="deliveryFormGrid">
                    <TextField
                      className="modernField"
                      size="small"
                      label="Full Name"
                      fullWidth
                      value={customer.name}
                      onChange={(e) =>
                        setCustomer({ ...customer, name: e.target.value })
                      }
                      disabled={loading}
                    />
                    <TextField
                      className="modernField"
                      size="small"
                      label="Phone Number"
                      fullWidth
                      value={customer.phone}
                      onChange={(e) =>
                        setCustomer({ ...customer, phone: e.target.value })
                      }
                      disabled={loading}
                    />
                    <TextField
                      className="modernField deliveryFormGrid__wide"
                      size="small"
                      label="Email Address"
                      type="email"
                      fullWidth
                      value={customer.email}
                      onChange={(e) =>
                        setCustomer({ ...customer, email: e.target.value })
                      }
                      disabled={loading}
                    />
                    <FormControl
                      fullWidth
                      size="small"
                      className="modernField"
                      disabled={loading}
                    >
                      <InputLabel id="donate-province-label">
                        Province / State
                      </InputLabel>
                      <Select
                        labelId="donate-province-label"
                        label="Province / State"
                        value={customer.province}
                        onChange={(e) =>
                          setCustomer((current) => ({
                            ...current,
                            province: e.target.value,
                            city: "",
                          }))
                        }
                      >
                        {provinces.map((province) => (
                          <MenuItem
                            key={province.isoCode}
                            value={province.isoCode}
                          >
                            {province.name}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                    <Autocomplete
                      className="modernField"
                      size="small"
                      options={cities}
                      value={customer.city || null}
                      onChange={(_e, newValue) =>
                        setCustomer((current) => ({
                          ...current,
                          city: newValue || "",
                        }))
                      }
                      disabled={loading || !customer.province}
                      renderInput={(params) => (
                        <TextField {...params} label="City / Town" fullWidth />
                      )}
                    />
                    <TextField
                      className="modernField deliveryFormGrid__wide"
                      size="small"
                      label="Street Address"
                      placeholder="Street, building/complex, unit number"
                      fullWidth
                      multiline
                      rows={2}
                      value={customer.address}
                      onChange={(e) =>
                        setCustomer((current) => ({
                          ...current,
                          address: e.target.value,
                        }))
                      }
                      disabled={loading}
                    />
                  </div>
                </>
              )}

              <FormControlLabel
                className="deliveryConsent"
                disabled={loading}
                control={
                  <Checkbox
                    size="small"
                    checked={consentAccepted}
                    onChange={(e) => setConsentAccepted(e.target.checked)}
                  />
                }
                label={
                  <span>
                    I understand this donation is a crypto payment that is{" "}
                    <strong>
                      final and cannot be reversed, cancelled or refunded
                    </strong>{" "}
                    once confirmed on-chain, that it goes directly to an
                    independent store trading on WRHSE, and I accept the{" "}
                    <Link href="/terms" target="_blank" rel="noopener">
                      Terms of Service
                    </Link>{" "}
                    and{" "}
                    <Link href="/privacy" target="_blank" rel="noopener">
                      Privacy Policy
                    </Link>
                    .
                  </span>
                }
              />
            </DialogContent>
            <DialogActions className="paymentDialogActions">
              <Button
                className="paymentCancelBtn"
                onClick={() => setStep(STEP.AMOUNT)}
                disabled={loading}
              >
                Back
              </Button>
              <Button
                variant="contained"
                className="donate-pay-btn"
                disabled={
                  loading ||
                  !countryEligible ||
                  !consentAccepted ||
                  Boolean(pendingRecord) ||
                  (paymentMode === "wallet" && !walletAddress)
                }
                onClick={handlePayment}
                startIcon={
                  loading ? (
                    <CircularProgress size={16} color="inherit" />
                  ) : null
                }
              >
                {loading
                  ? "Processing…"
                  : pendingRecord
                    ? "Donation paid"
                    : `Donate ${formatUsdc(parsedAmount)} USDC`}
              </Button>
              {pendingRecord && (
                <Button
                  variant="outlined"
                  className="donate-pay-btn"
                  disabled={loading}
                  onClick={() => recordDonation(pendingRecord)}
                >
                  Retry recording donation
                </Button>
              )}
            </DialogActions>
          </>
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
          <>
            <DialogContent className="paymentDialogContent paymentSuccessContent">
              <CheckCircleOutlineIcon className="paymentSuccessIcon" />
              <Typography variant="h6">Thank you!</Typography>
              <Typography
                variant="body2"
                sx={{ opacity: 0.75, textAlign: "center" }}
              >
                {finalizing
                  ? `Payment confirmed. Your ${formatUsdc(paidAmount ?? parsedAmount)} USDC donation is being finalized.`
                  : `Your ${formatUsdc(paidAmount ?? parsedAmount)} USDC donation to ${store?.name} is confirmed.`}
              </Typography>
              {pendingRecord && !finalizing && error && (
                <Alert severity="info" sx={{ textAlign: "left" }}>
                  {error}
                </Alert>
              )}
              {pendingRecord && !finalizing && (
                <Button
                  variant="outlined"
                  onClick={() => recordDonation(pendingRecord)}
                >
                  Retry finalizing donation
                </Button>
              )}
              {txSignature && (
                <Link
                  href={buildSolscanTxUrl(txSignature)}
                  target="_blank"
                  rel="noopener"
                  sx={{ fontSize: 13, mt: 1 }}
                >
                  View transaction
                </Link>
              )}
            </DialogContent>
            <DialogActions className="paymentDialogActions paymentSuccessActions">
              <Button
                variant="contained"
                className="donate-pay-btn"
                onClick={handleClose}
                disabled={finalizing}
              >
                Done
              </Button>
            </DialogActions>
          </>
        )}
      </DonationDialog>
    </>
  );
};

export default Donate;
