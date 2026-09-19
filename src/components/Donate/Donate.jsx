import React, { useEffect, useMemo, useRef, useState } from "react";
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
import { Connection, Transaction } from "@solana/web3.js";
import { makePaymentsRequest } from "../../makePaymentsRequest";
import { createPaymentIntent } from "../../createPaymentIntent";
import { getPaymentErrorMessage } from "../../lib/paymentError";
import { recordOrder } from "../../api/storeApi";
import { showToast } from "../../lib/toastStore";
import {
  getActiveProvider,
  getStoredWalletId,
  clearStoredWallet,
  ensureConnected,
} from "../../walletProviders";
import DonationDialog from "./DonationDialog";
import { detectCountry } from "../../lib/detectCountry";
import { buildSolscanTxUrl } from "../../lib/solanaCluster";
import {
  SUPPORTED_COUNTRIES,
  getCountryName,
  getStatesOfCountry,
  getCitiesOfState,
  loadDeliveryLocations,
} from "../../lib/deliveryLocations";
import "./Donate.scss";

// Same on-chain client the Cart payment dialog uses — see Cart.jsx for why
// this is the buyer's own connection, not the backend's.
const solanaConnection = new Connection(
  import.meta.env.VITE_SOLANA_RPC,
  "confirmed",
);
const MAX_BLOCKHASH_RETRIES = 2;
function isBlockhashExpiredError(err) {
  return /blockhash not found|block height exceeded/i.test(err?.message || "");
}

const PRESET_AMOUNTS = [5, 10, 25, 50];
const PAYMENT_METHOD = "USDC";

const STEP = { AMOUNT: "AMOUNT", DETAILS: "DETAILS", SUCCESS: "SUCCESS" };

// Donation checkout for a single store. Deliberately its own component
// rather than a Cart.jsx mode — a donation has no line items, quantities,
// delivery, or tickets — but it reuses Cart's payment dialog shell (steps,
// classes, wallet/AML/build/sign/verify flow) so it looks and behaves like
// the same checkout everywhere else in the app.
//
// createPaymentIntent/recordOrder below send a donation-shaped payload
// ({ type: "donation", storeId, amountUsdc }). wrhseapi resolves the
// tenant from storeId rather than a lineItem's productId — see the
// donation branches of its webthree.controller.js createPaymentIntent and
// order.controller.js POST /orders.
const Donate = ({ store }) => {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(STEP.AMOUNT);
  const [amount, setAmount] = useState("10");
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [intentId, setIntentId] = useState(null);
  const [txSignature, setTxSignature] = useState(null);
  // A verified blockchain payment must never be sent through the payment
  // flow a second time just because recording it in WRHSE failed. Keep the
  // exact idempotent payload here so the buyer can retry the record only.
  const [pendingRecord, setPendingRecord] = useState(null);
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
  const idempotencyKeyRef = useRef(null);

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
    if (!open || locationData) return undefined;
    let alive = true;
    setLocationsFailed(false);
    loadDeliveryLocations()
      .then((data) => {
        if (alive) setLocationData(data);
      })
      .catch(() => {
        if (alive) setLocationsFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [open, locationData]);

  const setPaymentError = (message) => {
    setError(message);
    showToast(message, "error");
  };

  // Navbar writes this value after a wallet connection, but localStorage
  // does not trigger a React re-render in this component. Read it at the
  // moment an action occurs so a just-connected wallet works immediately.
  const getWalletAddress = () => localStorage.getItem("walletAddress");

  const handleOpen = () => {
    if (!getActiveProvider() || !getWalletAddress()) {
      showToast("Please connect your wallet first.", "error");
      return;
    }
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
    setStep(STEP.AMOUNT);
    setAmount("10");
    setError(null);
    setIntentId(null);
    setTxSignature(null);
    setPendingRecord(null);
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
    idempotencyKeyRef.current = null;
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

  const ensureIntentAndEligibility = async (walletAddress) => {
    try {
      let currentIntentId = intentId;
      if (!currentIntentId) {
        if (!idempotencyKeyRef.current)
          idempotencyKeyRef.current = crypto.randomUUID();
        const intent = await createPaymentIntent({
          customer: { ...customer, country: detectedCountry },
          lineItems: [
            {
              type: "donation",
              storeId: store.id,
              title: `Donation to ${store.name}`,
              unitPriceUsdc: parsedAmount,
              quantity: 1,
            },
          ],
          idempotencyKey: idempotencyKeyRef.current,
        });
        currentIntentId = intent.intentId;
        setIntentId(currentIntentId);
      }

      const res = await makePaymentsRequest.get(
        `/webthree/check-aml-eligibility?intentId=${currentIntentId}&wallet=${walletAddress}`,
      );
      if (!res.data?.eligible) {
        setPaymentError(
          "This wallet is not eligible to complete this transaction.",
        );
        return null;
      }
      return currentIntentId;
    } catch (err) {
      setPaymentError(getPaymentErrorMessage(err));
      return null;
    }
  };

  const recordDonation = async (payload) => {
    setLoading(true);
    setError(null);
    try {
      await recordOrder(payload);
      setTxSignature(payload.txSignature);
      setPendingRecord(null);
      setStep(STEP.SUCCESS);
    } catch (recordErr) {
      console.error("Could not record donation order:", recordErr);
      setTxSignature(payload.txSignature);
      setPendingRecord(payload);
      setPaymentError(
        "Your donation was paid, but we could not record it yet. Do not pay again. Use Retry recording donation.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handlePayment = async () => {
    const formError = validateForm();
    if (!amountValid || formError) {
      if (formError) setPaymentError(formError);
      return;
    }

    const walletId = getStoredWalletId();
    const walletAddress = getWalletAddress();
    if (!walletId || !walletAddress) {
      setPaymentError("Please connect your wallet first.");
      return;
    }

    setLoading(true);
    setError(null);

    let provider;
    try {
      provider = await ensureConnected(walletId, walletAddress);
    } catch (err) {
      if (
        err.message === "wallet_account_mismatch" ||
        err.message === "wallet_not_installed"
      ) {
        clearStoredWallet();
      }
      setPaymentError(
        err.message === "wallet_account_mismatch"
          ? "Your wallet's active account has changed. Please reconnect and try again."
          : "Please connect your wallet first.",
      );
      setLoading(false);
      return;
    }

    try {
      const currentIntentId = await ensureIntentAndEligibility(walletAddress);
      if (!currentIntentId) return;

      const buildRes = await makePaymentsRequest.post(
        "/webthree/build-payment-transaction",
        {
          intentId: currentIntentId,
          walletAddress,
          paymentMethod: PAYMENT_METHOD,
          feeMode: "buyer",
        },
      );
      const { orderId, transaction: serializedTransaction } = buildRes.data;

      let signature;
      for (let attempt = 0; ; attempt++) {
        const transaction = Transaction.from(
          Buffer.from(serializedTransaction, "base64"),
        );
        if (attempt > 0) {
          const { blockhash } =
            await solanaConnection.getLatestBlockhash("confirmed");
          transaction.recentBlockhash = blockhash;
        }

        let signedTransaction;
        try {
          signedTransaction = await provider.signTransaction(transaction);
        } catch (signErr) {
          setPaymentError(
            signErr.code === 4001
              ? "Transaction cancelled."
              : "Could not sign the transaction. Please try again.",
          );
          return;
        }

        try {
          signature = await solanaConnection.sendRawTransaction(
            signedTransaction.serialize(),
            {
              skipPreflight: false,
              maxRetries: 3,
            },
          );
          await solanaConnection.confirmTransaction(signature, "confirmed");
          break;
        } catch (sendErr) {
          if (
            isBlockhashExpiredError(sendErr) &&
            attempt < MAX_BLOCKHASH_RETRIES
          ) {
            showToast("That approval took a little long. Retrying…", "info");
            continue;
          }
          throw sendErr;
        }
      }

      const verifyRes = await makePaymentsRequest.post(
        "/webthree/verify-payment",
        {
          intentId: currentIntentId,
          signature,
          walletAddress,
          paymentMethod: PAYMENT_METHOD,
        },
      );

      if (verifyRes.data?.success) {
        await recordDonation({
          // This is the required idempotent field in orderCreateSchema.
          // The former `id` field was discarded by validation, so paid
          // donations were rejected before they could reach analytics.
          externalOrderId: orderId,
          type: "donation",
          storeId: store.id,
          amountUsdc: parsedAmount,
          paymentMethod: PAYMENT_METHOD,
          walletAddress,
          txSignature: signature,
          customer: { ...customer, country: detectedCountry },
        });
      } else {
        setPaymentError(
          "Payment could not be verified. Please contact support.",
        );
      }
    } catch (err) {
      console.error("Donation payment error:", err);
      setPaymentError(
        err.response?.data?.message ||
          err.response?.data?.error?.message ||
          "Payment failed. Please try again.",
      );
    } finally {
      setLoading(false);
    }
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
                  <span>{parsedAmount.toFixed(2)} USDC</span>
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
                  Boolean(pendingRecord)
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
                    : `Donate ${parsedAmount.toFixed(2)} USDC`}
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

        {step === STEP.SUCCESS && (
          <>
            <DialogContent className="paymentDialogContent paymentSuccessContent">
              <CheckCircleOutlineIcon className="paymentSuccessIcon" />
              <Typography variant="h6">Thank you!</Typography>
              <Typography
                variant="body2"
                sx={{ opacity: 0.75, textAlign: "center" }}
              >
                Your {parsedAmount.toFixed(2)} USDC donation to {store?.name} is
                on its way.
              </Typography>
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
