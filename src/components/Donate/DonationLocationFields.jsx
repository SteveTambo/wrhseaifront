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
  return (
    <>
      {" "}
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
          {locationsFailed && (
            <Alert severity="error" sx={{ mb: 1 }}>
              Couldn&apos;t load the delivery location list. Please reopen the
              dialog and try again.
            </Alert>
          )}
          <div className="deliveryFormGrid">
            <TextField
              className="modernField"
              size="small"
              label="Full Name"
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
              label="Phone Number"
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
              label="Email Address"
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
                Province / State
              </InputLabel>
              <Select
                labelId="donate-province-label"
                label="Province / State"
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
