import React from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  DialogActions,
  DialogContent,
  FormControlLabel,
  Link,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import PaymentModeChoice from "../Cart/PaymentModeChoice";
import DonationLocationFields from "./DonationLocationFields";
import { formatUsdc } from "../../lib/money";

const PRESET_AMOUNTS = [5, 10, 25, 50];

/** @param {any} props */
export function DonationAmountStep(props) {
  const {
    storeName,
    error,
    paymentMode,
    setPaymentMode,
    loading,
    amount,
    setAmount,
    parsedAmount,
    amountValid,
    setStep,
    onClose,
  } = props;
  return (
    <>
      <div className="paymentDialogHeader">
        <Typography variant="h6" className="paymentDialogTitle">
          Donate to {storeName}
        </Typography>
        <button
          type="button"
          className="paymentDialogClose"
          onClick={onClose}
          aria-label="Close"
        >
          ×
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
          value={PRESET_AMOUNTS.includes(parsedAmount) ? parsedAmount : null}
          onChange={(_event, value) =>
            value !== null && setAmount(String(value))
          }
        >
          {PRESET_AMOUNTS.map((value) => (
            <ToggleButton key={value} value={value}>
              ${value}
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
            onChange={(event) => setAmount(event.target.value)}
          />
        </div>
      </DialogContent>
      <DialogActions className="paymentDialogActions">
        <Button className="paymentCancelBtn" onClick={onClose}>
          Cancel
        </Button>
        <Button
          className="donate-pay-btn"
          disabled={!amountValid}
          onClick={() => setStep("DETAILS")}
        >
          Next
        </Button>
      </DialogActions>
    </>
  );
}

/** @param {any} props */
export function DonationDetailsStep(props) {
  const {
    error,
    parsedAmount,
    countryEligible,
    locationsFailed,
    provinces,
    cities,
    customer,
    setCustomer,
    loading,
    consentAccepted,
    setConsentAccepted,
    setStep,
    paymentMode,
    walletAddress,
    pendingRecord,
    handlePayment,
    recordDonation,
  } = props;
  return (
    <>
      <div className="paymentDialogHeader">
        <button
          type="button"
          className="paymentDialogBack"
          onClick={() => setStep("AMOUNT")}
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
        <DonationLocationFields
          {...{
            countryEligible,
            locationsFailed,
            provinces,
            cities,
            customer,
            setCustomer,
            loading,
          }}
        />
        <FormControlLabel
          className="deliveryConsent"
          disabled={loading}
          control={
            <Checkbox
              size="small"
              checked={consentAccepted}
              onChange={(event) => setConsentAccepted(event.target.checked)}
            />
          }
          label={
            <span>
              I understand this donation is a crypto payment that is{" "}
              <strong>
                final and cannot be reversed, cancelled or refunded
              </strong>{" "}
              once confirmed on-chain, that it goes directly to an independent
              store trading on WRHSE, and I accept the{" "}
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
          onClick={() => setStep("AMOUNT")}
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
            loading ? <CircularProgress size={16} color="inherit" /> : null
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
  );
}
