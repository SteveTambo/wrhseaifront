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
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import {
  SUPPORTED_COUNTRIES,
  getCountryName,
} from "../../lib/deliveryLocations";

interface CartDetailsStepProps {
  customer: CartCustomer;
  setCustomer: Dispatch<SetStateAction<CartCustomer>>;
  countryEligible: boolean | null;
  locationsFailed: boolean;
  loading: boolean;
  provinces: CartProvince[];
  cities: string[];
  consentAccepted: boolean;
  setConsentAccepted: (value: boolean) => void;
  handleClose: () => void;
  handleBack: () => void;
  handlePayment: () => void;
  error: string | null;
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
  | "eligibilityStatus"
  | "countryEligible"
  | "locationsFailed"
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
  eligibilityStatus,
  countryEligible,
  locationsFailed,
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
  return (
    <DialogContent className="paymentDialogContent" sx={{ pt: 0 }}>
      {summary}
      {paymentStage && (
        <Alert severity="info" role="status">
          {paymentStage}
        </Alert>
      )}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      {eligibilityStatus === "not_eligible" && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Your wallet address doesn&apos;t meet the AML/compliance requirements
          for this transaction.
        </Alert>
      )}
      {eligibilityStatus === "error" && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          We couldn&apos;t verify your wallet&apos;s eligibility. Please try
          again.
        </Alert>
      )}
      {countryEligible === null ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 3 }}>
          <CircularProgress size={24} />
        </Box>
      ) : countryEligible === false ? (
        <Alert severity="error" sx={{ mb: 1 }}>
          WRHSE doesn&apos;t currently deliver to your location. We ship to{" "}
          {SUPPORTED_COUNTRIES.map(getCountryName).join(", ")}.
        </Alert>
      ) : (
        <>
          {locationsFailed && !attendanceOnly && !quickOrder && (
            <Alert severity="error" sx={{ mb: 1 }}>
              Couldn&apos;t load the delivery location list. Check your
              connection and reopen the cart — you can&apos;t complete an order
              without picking a province and city.
            </Alert>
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
                I understand this is a crypto payment that is{" "}
                <strong>
                  final and cannot be reversed, cancelled or refunded
                </strong>{" "}
                once confirmed on-chain, that the item is sold by an independent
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
  loading,
  provinces,
  cities,
  consentAccepted,
  setConsentAccepted,
  handleClose,
  handleBack,
  handlePayment,
  error,
  eligibilityStatus,
  scanMode = false,
  paymentStage,
  invalidFields = [],
  summary = null,
  attendanceOnly = false,
  quickOrder = false,
}: CartDetailsStepProps) {
  const invalid = (key: string) => invalidFields.includes(key);
  return (
    <>
      <div className="paymentDialogHeader">
        <Typography variant="h6" className="paymentDialogTitle">
          {attendanceOnly
            ? "Attendee Details"
            : quickOrder
              ? "Order Details"
              : "Delivery Details"}
        </Typography>
        <button
          type="button"
          className="paymentDialogClose"
          onClick={handleClose}
          aria-label="Close"
          disabled={loading}
        >
          <CloseIcon fontSize="small" />
        </button>
      </div>

      <CartDetailsContent
        summary={summary}
        paymentStage={paymentStage}
        error={error}
        eligibilityStatus={eligibilityStatus}
        countryEligible={countryEligible}
        locationsFailed={locationsFailed}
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
          Back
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
            ? "Processing…"
            : scanMode
              ? "Show payment QR"
              : "Pay & confirm"}
        </Button>
      </DialogActions>
    </>
  );
}
