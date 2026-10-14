import React from "react";
import {
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  Alert,
  FormControl,
  FormControlLabel,
  Checkbox,
  Link,
  InputLabel,
  Select,
  MenuItem,
  Autocomplete,
  TextField,
  CircularProgress,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import {
  SUPPORTED_COUNTRIES,
  getCountryName,
} from "../../lib/deliveryLocations";

/** @typedef {{ name: string, phone: string, email: string, province: string, city: string, address: string }} Customer */
/** @typedef {{ isoCode: string, name: string }} Province */
/** @typedef {{
 * customer: Customer,
 * setCustomer: (value: Customer | ((current: Customer) => Customer)) => void,
 * countryEligible: boolean|null,
 * locationsFailed: boolean,
 * loading: boolean,
 * provinces: Province[],
 * cities: string[],
 * consentAccepted: boolean,
 * setConsentAccepted: (value: boolean) => void,
 * handleClose: () => void,
 * handleBack: () => void,
 * handlePayment: () => void,
 * error: string|null,
 * eligibilityStatus: string|null,
 * paymentStage?: string|null,
 * scanMode?: boolean,
 * attendanceOnly?: boolean,
 * invalidFields?: string[],
 * summary?: React.ReactNode
 * }} CartDetailsStepProps */

export default function CartDetailsStep(
  /** @type {CartDetailsStepProps} */ {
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
  },
) {
  const invalid = (/** @type {string} */ key) => invalidFields.includes(key);
  return (
    <>
      <div className="paymentDialogHeader">
        <Typography variant="h6" className="paymentDialogTitle">
          {attendanceOnly ? "Attendee Details" : "Delivery Details"}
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
            Your wallet address doesn&apos;t meet the AML/compliance
            requirements for this transaction.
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
            WRHSE doesn't currently deliver to your location. We ship to{" "}
            {SUPPORTED_COUNTRIES.map(getCountryName).join(", ")}.
          </Alert>
        ) : (
          <>
            {locationsFailed && !attendanceOnly && (
              <Alert severity="error" sx={{ mb: 1 }}>
                Couldn&apos;t load the delivery location list. Check your
                connection and reopen the cart — you can&apos;t complete an
                order without picking a province and city.
              </Alert>
            )}

            <div className="deliveryFormGrid">
              <TextField
                className="modernField"
                size="small"
                id="checkout-name"
                error={invalid("name")}
                label="Full Name"
                autoComplete="name"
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
                id="checkout-phone"
                error={invalid("phone")}
                label="Phone Number"
                type="tel"
                autoComplete="tel"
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
                id="checkout-email"
                error={invalid("email")}
                label="Email Address"
                type="email"
                autoComplete="email"
                fullWidth
                value={customer.email}
                onChange={(e) =>
                  setCustomer({ ...customer, email: e.target.value })
                }
                disabled={loading}
              />

              {!attendanceOnly && (
                <>
                  <FormControl
                    fullWidth
                    size="small"
                    className="modernField"
                    disabled={loading}
                    error={invalid("province")}
                  >
                    <InputLabel id="province-label">
                      Province / State
                    </InputLabel>
                    <Select
                      labelId="province-label"
                      label="Province / State"
                      value={customer.province}
                      onChange={(e) =>
                        setCustomer((c) => ({
                          ...c,
                          province: e.target.value,
                          city: "",
                        }))
                      }
                    >
                      {provinces.map((p) => (
                        <MenuItem key={p.isoCode} value={p.isoCode}>
                          {p.name}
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
                      setCustomer((c) => ({ ...c, city: newValue || "" }))
                    }
                    disabled={loading || !customer.province}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        label="City / Town"
                        fullWidth
                        error={invalid("city")}
                      />
                    )}
                  />

                  <TextField
                    className="modernField deliveryFormGrid__wide"
                    size="small"
                    id="checkout-address"
                    error={invalid("address")}
                    label="Street Address"
                    autoComplete="street-address"
                    placeholder="Street, building/complex, unit number"
                    fullWidth
                    multiline
                    rows={2}
                    value={customer.address}
                    onChange={(e) =>
                      setCustomer((c) => ({ ...c, address: e.target.value }))
                    }
                    disabled={loading}
                  />
                </>
              )}
            </div>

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
                  I understand this is a crypto payment that is{" "}
                  <strong>
                    final and cannot be reversed, cancelled or refunded
                  </strong>{" "}
                  once confirmed on-chain, that the item is sold by an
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
          </>
        )}
      </DialogContent>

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
