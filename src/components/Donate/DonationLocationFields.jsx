import React from "react";
import {
  Alert,
  Autocomplete,
  Box,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  TextField,
} from "@mui/material";
import { useTranslation } from "../../i18n";
import {
  getCountryName,
  SUPPORTED_COUNTRIES,
} from "../../lib/deliveryLocations";

/** @param {any} props */
export default function DonationLocationFields({
  countryEligible,
  locationsFailed,
  provinces,
  cities,
  customer,
  setCustomer,
  loading,
}) {
  const { t } = useTranslation();
  return (
    <>
      {" "}
      {countryEligible === null ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 3 }}>
          <CircularProgress size={24} />
        </Box>
      ) : countryEligible === false ? (
        <Alert severity="error" sx={{ mb: 1 }}>
          {t("donate.location.notDelivering", {
            countries: SUPPORTED_COUNTRIES.map(getCountryName).join(", "),
          })}
        </Alert>
      ) : (
        <>
          {locationsFailed && (
            <Alert severity="error" sx={{ mb: 1 }}>
              {t("donate.location.listFailed")}
            </Alert>
          )}
          <div className="deliveryFormGrid">
            <TextField
              className="modernField"
              size="small"
              label={t("checkout.fullName")}
              fullWidth
              value={customer.name}
              onChange={(event) =>
                setCustomer({ ...customer, name: event.target.value })
              }
              disabled={loading}
            />
            <TextField
              className="modernField"
              size="small"
              label={t("checkout.phoneNumber")}
              fullWidth
              value={customer.phone}
              onChange={(event) =>
                setCustomer({ ...customer, phone: event.target.value })
              }
              disabled={loading}
            />
            <TextField
              className="modernField deliveryFormGrid__wide"
              size="small"
              label={t("checkout.emailAddress")}
              type="email"
              fullWidth
              value={customer.email}
              onChange={(event) =>
                setCustomer({ ...customer, email: event.target.value })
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
                {t("checkout.provinceState")}
              </InputLabel>
              <Select
                labelId="donate-province-label"
                label={t("checkout.provinceState")}
                value={customer.province}
                onChange={(event) =>
                  setCustomer(
                    /** @type {(current: any) => any} */ (
                      (current) => ({
                        ...current,
                        province: event.target.value,
                        city: "",
                      })
                    ),
                  )
                }
              >
                {
                  /** @type {any[]} */ (provinces).map((province) => (
                    <MenuItem key={province.isoCode} value={province.isoCode}>
                      {province.name}
                    </MenuItem>
                  ))
                }
              </Select>
            </FormControl>
            <Autocomplete
              className="modernField"
              size="small"
              options={cities}
              value={customer.city || null}
              onChange={(_event, value) =>
                setCustomer(
                  /** @type {(current: any) => any} */ (
                    (current) => ({ ...current, city: value || "" })
                  ),
                )
              }
              disabled={loading || !customer.province}
              slotProps={{ paper: { className: "modernAutocompletePaper" } }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label={t("checkout.cityTown")}
                  fullWidth
                />
              )}
            />
            <TextField
              className="modernField deliveryFormGrid__wide"
              size="small"
              label={t("checkout.streetAddress")}
              placeholder={t("checkout.addressPlaceholder")}
              fullWidth
              multiline
              rows={2}
              value={customer.address}
              onChange={(event) =>
                setCustomer(
                  /** @type {(current: any) => any} */ (
                    (current) => ({
                      ...current,
                      address: event.target.value,
                    })
                  ),
                )
              }
              disabled={loading}
            />
          </div>
        </>
      )}
    </>
  );
}
