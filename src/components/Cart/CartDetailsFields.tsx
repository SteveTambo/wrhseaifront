import type { Dispatch, SetStateAction } from "react";
import {
  Autocomplete,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  TextField,
} from "@mui/material";

export interface CartCustomer {
  name: string;
  phone: string;
  email: string;
  province: string;
  city: string;
  address: string;
}

export interface CartProvince {
  isoCode: string;
  name: string;
}

interface CartDetailsFieldsProps {
  customer: CartCustomer;
  setCustomer: Dispatch<SetStateAction<CartCustomer>>;
  loading: boolean;
  invalid: (field: string) => boolean;
}

export function DeliveryFields({
  customer,
  setCustomer,
  provinces,
  cities,
  loading,
  invalid,
}: CartDetailsFieldsProps & {
  provinces: CartProvince[];
  cities: string[];
}) {
  return (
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
        onChange={(event) =>
          setCustomer({ ...customer, name: event.target.value })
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
        onChange={(event) =>
          setCustomer({ ...customer, phone: event.target.value })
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
        error={invalid("province")}
      >
        <InputLabel id="province-label">Province / State</InputLabel>
        <Select
          labelId="province-label"
          label="Province / State"
          value={customer.province}
          onChange={(event) =>
            setCustomer((current) => ({
              ...current,
              province: event.target.value,
              city: "",
            }))
          }
        >
          {provinces.map((province) => (
            <MenuItem key={province.isoCode} value={province.isoCode}>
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
        onChange={(_event, newValue) =>
          setCustomer((current) => ({ ...current, city: newValue || "" }))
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
        onChange={(event) =>
          setCustomer((current) => ({
            ...current,
            address: event.target.value,
          }))
        }
        disabled={loading}
      />
    </div>
  );
}

export function AttendeeFields({
  customer,
  setCustomer,
  loading,
  invalid,
}: CartDetailsFieldsProps) {
  return (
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
        onChange={(event) =>
          setCustomer({ ...customer, name: event.target.value })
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
        onChange={(event) =>
          setCustomer({ ...customer, phone: event.target.value })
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
        onChange={(event) =>
          setCustomer({ ...customer, email: event.target.value })
        }
        disabled={loading}
      />
    </div>
  );
}
