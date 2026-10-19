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
import { Trans } from "react-i18next";
import { useTranslation } from "../../i18n";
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
  const { t } = useTranslation();
  return (
    <>
      <div className="paymentDialogHeader">
        <Typography variant="h6" className="paymentDialogTitle">
          {t("donate.title", { storeName })}
        </Typography>
        <button
          type="button"
          className="paymentDialogClose"
          onClick={onClose}
          aria-label={t("checkout.close")}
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
              {t("donate.presetAmount", { value })}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        <div className="donateCustomAmount">
          <span className="donateCustomAmountLabel">
            {t("donate.customAmount")}
          </span>
          <TextField
            className="modernField"
            size="small"
            fullWidth
            label={t("donate.amountLabel")}
            type="number"
            inputProps={{ min: 1, step: "0.01" }}
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </div>
      </DialogContent>
      <DialogActions className="paymentDialogActions">
        <Button className="paymentCancelBtn" onClick={onClose}>
          {t("checkout.cancel")}
        </Button>
        <Button
          className="donate-pay-btn"
          disabled={!amountValid}
          onClick={() => setStep("DETAILS")}
        >
          {t("checkout.next")}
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
  const { t } = useTranslation();
  return (
    <>
      <div className="paymentDialogHeader">
        <button
          type="button"
          className="paymentDialogBack"
          onClick={() => setStep("AMOUNT")}
          disabled={loading}
          aria-label={t("donate.back")}
        >
          <ArrowBackIcon fontSize="small" />
        </button>
        <Typography variant="h6" className="paymentDialogTitle">
          {t("donate.confirmTitle")}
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
            <span>{t("donate.amountSummary")}</span>
            <span>
              {t("donate.amountUsdc", { amount: formatUsdc(parsedAmount) })}
            </span>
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
              <Trans
                i18nKey="donate.consent"
                components={{
                  strong: <strong />,
                  terms: <Link href="/terms" target="_blank" rel="noopener" />,
                  privacy: (
                    <Link href="/privacy" target="_blank" rel="noopener" />
                  ),
                }}
              />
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
          {t("donate.back")}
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
            ? t("donate.processing")
            : pendingRecord
              ? t("donate.paid")
              : t("donate.pay", { amount: formatUsdc(parsedAmount) })}
        </Button>
        {pendingRecord && (
          <Button
            variant="outlined"
            className="donate-pay-btn"
            disabled={loading}
            onClick={() => recordDonation(pendingRecord)}
          >
            {t("donate.retryRecording")}
          </Button>
        )}
      </DialogActions>
    </>
  );
}
