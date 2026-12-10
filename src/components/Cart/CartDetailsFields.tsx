import type { Dispatch, SetStateAction } from "react";
import {
  Autocomplete,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  TextField,
} from "@mui/material";
import { useTranslation } from "../../i18n";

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
  const { t } = useTranslation();
  return (
    <div className="deliveryFormGrid">
      <p className="deliveryFormGrid__wide deliveryOptionalNote">
        {t("cart.details.optionalNote")}
      </p>
      <p className="deliveryFormGrid__wide deliveryFormSectionTitle">
        {t("cart.details.contactSection")}
      </p>
      <TextField
        className="modernField"
        size="small"
        id="checkout-name"
        error={invalid("name")}
        label={t("checkout.fullName")}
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
        label={t("checkout.phoneNumber")}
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
        label={t("checkout.emailAddress")}
        type="email"
        autoComplete="email"
        fullWidth
        value={customer.email}
        onChange={(event) =>
          setCustomer({ ...customer, email: event.target.value })
        }
        disabled={loading}
      />
      <p className="deliveryFormGrid__wide deliveryFormSectionTitle">
        {t("cart.details.deliverySection")}
      </p>
      <FormControl
        fullWidth
        size="small"
        className="modernField"
        disabled={loading}
        error={invalid("province")}
      >
        <InputLabel id="province-label">
          {t("checkout.provinceState")}
        </InputLabel>
        <Select
          labelId="province-label"
          label={t("checkout.provinceState")}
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
        slotProps={{ paper: { className: "modernAutocompletePaper" } }}
        renderInput={(params) => (
          <TextField
            {...params}
            label={t("checkout.cityTown")}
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
        label={t("checkout.streetAddress")}
        autoComplete="street-address"
        placeholder={t("checkout.addressPlaceholder")}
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
      <DeliveryAddressPrompt customer={customer} />
    </div>
  );
}

// Details stay optional, so this only informs: a delivery needs somewhere to
// go, and the seller can only reach the buyer if they left a way to.
function DeliveryAddressPrompt({ customer }: { customer: CartCustomer }) {
  const { t } = useTranslation();
  if (customer.address.trim()) return null;
  const noContact = !customer.phone.trim() && !customer.email.trim();
  return (
    <p className="deliveryFormGrid__wide deliveryAddressPrompt" role="note">
      {t(
        noContact ? "cart.details.noContactNote" : "cart.details.noAddressNote",
      )}
    </p>
  );
}

export function ContactFields({
  customer,
  setCustomer,
  loading,
  invalid,
}: CartDetailsFieldsProps) {
  const { t } = useTranslation();
  return (
    <div className="deliveryFormGrid">
      <p className="deliveryFormGrid__wide deliveryOptionalNote">
        {t("cart.details.optionalNote")}
      </p>
      <p className="deliveryFormGrid__wide deliveryFormSectionTitle">
        {t("cart.details.contactSection")}
      </p>
      <TextField
        className="modernField"
        size="small"
        id="checkout-name"
        error={invalid("name")}
        label={t("checkout.fullName")}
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
        label={t("checkout.phoneNumber")}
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
        label={t("checkout.emailAddress")}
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
