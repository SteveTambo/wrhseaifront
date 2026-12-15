import type { Dispatch, ReactNode, SetStateAction } from "react";
import {
  ContactFields,
  DeliveryFields,
  type CartCustomer,
  type CartProvince,
} from "./CartDetailsFields";
import {
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  Alert,
  FormControlLabel,
  Checkbox,
  Link,
  CircularProgress,
  LinearProgress,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import {
  SUPPORTED_COUNTRIES,
  getCountryName,
} from "../../lib/deliveryLocations";
import { Trans } from "react-i18next";
import { useTranslation } from "../../i18n";
import { StuckEvmPaymentActions } from "./CartMethodStep";

interface CartDetailsStepProps {
  customer: CartCustomer;
  setCustomer: Dispatch<SetStateAction<CartCustomer>>;
  countryEligible: boolean | null;
  locationsFailed: boolean;
  deliveryProfileLoadError?: boolean;
  deliveryProfileLoading?: boolean;
  deliveryProfileAutofilled?: boolean;
  loading: boolean;
  provinces: CartProvince[];
  cities: string[];
  consentAccepted: boolean;
  setConsentAccepted: (value: boolean) => void;
  handleClose: () => void;
  handleBack: () => void;
  handlePayment: () => void;
  error: string | null;
  pendingEvmPaymentActions?: boolean;
  canCancelPendingEvmPayment?: boolean;
  onRecoverPendingEvmPayment?: () => void;
  onCancelPendingEvmPayment?: () => Promise<boolean>;
  eligibilityStatus: string | null;
  paymentStage?: string | null;
  scanMode?: boolean;
  attendanceOnly?: boolean;
  quickOrder?: boolean;
  invalidFields?: string[];
  summary?: ReactNode;
}

interface CartDetailsContentProps extends Pick<
  CartDetailsStepProps,
  | "summary"
  | "paymentStage"
  | "error"
  | "pendingEvmPaymentActions"
  | "canCancelPendingEvmPayment"
  | "onRecoverPendingEvmPayment"
  | "onCancelPendingEvmPayment"
  | "eligibilityStatus"
  | "countryEligible"
  | "locationsFailed"
  | "deliveryProfileLoadError"
  | "deliveryProfileLoading"
  | "deliveryProfileAutofilled"
  | "attendanceOnly"
  | "quickOrder"
  | "customer"
  | "setCustomer"
  | "provinces"
  | "cities"
  | "loading"
  | "consentAccepted"
  | "setConsentAccepted"
> {
  invalid: (field: string) => boolean;
}

function CartDetailsContent({
  summary,
  paymentStage,
  error,
  pendingEvmPaymentActions = false,
  canCancelPendingEvmPayment = false,
  onRecoverPendingEvmPayment,
  onCancelPendingEvmPayment,
  eligibilityStatus,
  countryEligible,
  locationsFailed,
  deliveryProfileLoadError = false,
  deliveryProfileLoading = false,
  deliveryProfileAutofilled = false,
  attendanceOnly,
  quickOrder,
  customer,
  setCustomer,
  provinces,
  cities,
  loading,
  invalid,
  consentAccepted,
  setConsentAccepted,
}: CartDetailsContentProps) {
  const { t } = useTranslation();
  return (
    <DialogContent
      className={`paymentDialogContent${deliveryProfileAutofilled ? " paymentDialogContent--autofilled" : ""}`}
      sx={{ pt: 0 }}
    >
      {summary}
      {paymentStage && (
        <Alert severity="info" role="status">
          {paymentStage}
        </Alert>
      )}
      {pendingEvmPaymentActions ? (
        <StuckEvmPaymentActions
          error={error}
          pending={pendingEvmPaymentActions}
          canCancel={canCancelPendingEvmPayment}
          loading={loading}
          onRecover={onRecoverPendingEvmPayment}
          onCancel={onCancelPendingEvmPayment}
        />
      ) : (
        error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )
      )}
      {eligibilityStatus === "not_eligible" && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {t("cart.details.walletNotEligible")}
        </Alert>
      )}
      {eligibilityStatus === "error" && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {t("cart.details.walletCheckFailed")}
        </Alert>
      )}
      {countryEligible === null ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 3 }}>
          <CircularProgress size={24} />
        </Box>
      ) : countryEligible === false ? (
        <Alert severity="error" sx={{ mb: 1 }}>
          {t("cart.details.unsupportedLocation", {
            countries: SUPPORTED_COUNTRIES.map(getCountryName).join(", "),
          })}
        </Alert>
      ) : (
        <>
          {locationsFailed && !attendanceOnly && !quickOrder && (
            <Alert severity="error" sx={{ mb: 1 }}>
              {t("cart.details.locationsLoadFailed")}
            </Alert>
          )}
          {deliveryProfileLoadError && (
            <Alert severity="warning" sx={{ mb: 1 }}>
              {t("cart.details.savedDeliveryDetailsFailed")}
            </Alert>
          )}
          {deliveryProfileLoading && (
            <Box className="checkoutAutofillProgress" role="status">
              <Typography variant="body2">
                {t("cart.details.autofillLoading")}
              </Typography>
              <LinearProgress
                aria-label={t("cart.details.autofillLoading")}
                color="inherit"
              />
            </Box>
          )}
          {attendanceOnly || quickOrder ? (
            <ContactFields
              customer={customer}
              setCustomer={setCustomer}
              loading={loading}
              invalid={invalid}
            />
          ) : (
            <DeliveryFields
              customer={customer}
              setCustomer={setCustomer}
              provinces={provinces}
              cities={cities}
              loading={loading}
              invalid={invalid}
            />
          )}
          <div className="deliveryConsentCard">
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
                    i18nKey="cart.details.cryptoConsent"
                    components={{
                      strong: <strong />,
                      terms: (
                        <Link href="/terms" target="_blank" rel="noopener" />
                      ),
                      privacy: (
                        <Link href="/privacy" target="_blank" rel="noopener" />
                      ),
                    }}
                  />
                </span>
              }
            />
          </div>
        </>
      )}
    </DialogContent>
  );
}

export default function CartDetailsStep({
  customer,
  setCustomer,
  countryEligible,
  locationsFailed,
  deliveryProfileLoadError = false,
  deliveryProfileLoading = false,
  deliveryProfileAutofilled = false,
  loading,
  provinces,
  cities,
  consentAccepted,
  setConsentAccepted,
  handleClose,
  handleBack,
  handlePayment,
  error,
  pendingEvmPaymentActions = false,
  canCancelPendingEvmPayment = false,
  onRecoverPendingEvmPayment,
  onCancelPendingEvmPayment,
  eligibilityStatus,
  scanMode = false,
  paymentStage,
  invalidFields = [],
  summary = null,
  attendanceOnly = false,
  quickOrder = false,
}: CartDetailsStepProps) {
  const { t } = useTranslation();
  const invalid = (key: string) => invalidFields.includes(key);
  return (
    <>
      <div className="paymentDialogHeader">
        <Typography variant="h6" className="paymentDialogTitle">
          {attendanceOnly
            ? t("cart.details.attendeeTitle")
            : quickOrder
              ? t("cart.details.orderTitle")
              : t("cart.details.deliveryTitle")}
        </Typography>
        <button
          type="button"
          className="paymentDialogClose"
          onClick={handleClose}
          aria-label={t("cart.details.close")}
          disabled={loading}
        >
          <CloseIcon fontSize="small" />
        </button>
      </div>

      <CartDetailsContent
        summary={summary}
        paymentStage={paymentStage}
        error={error}
        pendingEvmPaymentActions={pendingEvmPaymentActions}
        canCancelPendingEvmPayment={canCancelPendingEvmPayment}
        onRecoverPendingEvmPayment={onRecoverPendingEvmPayment}
        onCancelPendingEvmPayment={onCancelPendingEvmPayment}
        eligibilityStatus={eligibilityStatus}
        countryEligible={countryEligible}
        locationsFailed={locationsFailed}
        deliveryProfileLoadError={deliveryProfileLoadError}
        deliveryProfileLoading={deliveryProfileLoading}
        deliveryProfileAutofilled={deliveryProfileAutofilled}
        attendanceOnly={attendanceOnly}
        quickOrder={quickOrder}
        customer={customer}
        setCustomer={setCustomer}
        provinces={provinces}
        cities={cities}
        loading={loading}
        invalid={invalid}
        consentAccepted={consentAccepted}
        setConsentAccepted={setConsentAccepted}
      />

      <DialogActions className="paymentDialogActions">
        <Button
          className="paymentCancelBtn"
          onClick={handleBack}
          disabled={loading}
        >
          {t("cart.details.back")}
        </Button>
        <Button
          className="paymentDoneBtn paymentDoneBtn--ivana"
          disabled={loading || countryEligible !== true || !consentAccepted}
          onClick={handlePayment}
          startIcon={
            loading ? (
              <CircularProgress size={20} color="inherit" />
            ) : (
              <img
                src="/img/ivana-mark.png"
                alt="IVANA"
                className="paymentDoneBtn__ivanaLogo"
              />
            )
          }
        >
          {loading
            ? t("cart.details.processing")
            : scanMode
              ? t("cart.details.showPaymentQr")
              : t("cart.details.payAndConfirm")}
        </Button>
      </DialogActions>
    </>
  );
}
