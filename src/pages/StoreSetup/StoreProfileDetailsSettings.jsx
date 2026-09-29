// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import React from "react";
import {
  Button,
  FormControl,
  FormHelperText,
  InputLabel,
  MenuItem,
  Select,
  TextField,
} from "@mui/material";
import ContentCopyOutlinedIcon from "@mui/icons-material/ContentCopyOutlined";
import QrCode2OutlinedIcon from "@mui/icons-material/QrCode2Outlined";

export default function StoreProfileDetailsSettings({
  profileTab,
  form,
  dispatchForm,
  setField,
  store,
  visibilityHint,
  showPrivateAccess,
  privateStoreUrl,
  showQrCode,
  supportedCountries,
  getCountryName,
}) {
  return (
    <div
      className="storeProfileDetailsSettings"
      hidden={profileTab !== "details"}
    >
      <FormControl fullWidth margin="normal">
        <InputLabel id="shipping-scope-label">Shipping</InputLabel>
        <Select
          labelId="shipping-scope-label"
          label="Shipping"
          value={form.shippingScope}
          onChange={(e) =>
            dispatchForm({
              type: "shipping-scope",
              value: e.target.value,
            })
          }
          required
        >
          <MenuItem value="LOCAL">Local. One country only</MenuItem>
          <MenuItem value="GLOBAL">
            Global. All {supportedCountries.length} countries WRHSE serves
          </MenuItem>
        </Select>
      </FormControl>

      {form.shippingScope === "LOCAL" && (
        <FormControl fullWidth margin="normal">
          <InputLabel id="shipping-country-label">Country</InputLabel>
          <Select
            labelId="shipping-country-label"
            label="Country"
            value={form.country}
            onChange={setField("country")}
            required
          >
            {supportedCountries.map((code) => (
              <MenuItem key={code} value={code}>
                {getCountryName(code)}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      )}

      <FormControl fullWidth margin="normal">
        <InputLabel id="store-visibility-label">Store visibility</InputLabel>
        <Select
          labelId="store-visibility-label"
          label="Store visibility"
          value={form.isPublic ? "public" : "private"}
          // Locked during initial setup (no store saved yet) — a store
          // has to exist, privately, before the public journey (review
          // + publication fee once it's already public) makes sense.
          // wrhseapi's setMe enforces this server-side too, so this
          // isn't the only thing standing between a new store and
          // skipping straight to public.
          disabled={!store}
          onChange={(e) =>
            dispatchForm({ type: "visibility", value: e.target.value })
          }
        >
          <MenuItem value="public">Public. Show in marketplace areas</MenuItem>
          <MenuItem value="private">
            Private. Only people with your link can view it
          </MenuItem>
        </Select>
        <FormHelperText>
          {store
            ? visibilityHint
            : "New stores start private. You can switch to public once your initial setup is saved."}
        </FormHelperText>
      </FormControl>

      {showPrivateAccess && (
        <TextField
          fullWidth
          margin="normal"
          label="Private store link"
          value={privateStoreUrl}
          helperText="Share this unique link with people you want to visit your store."
          InputProps={{
            readOnly: true,
            endAdornment: (
              <>
                <Button
                  size="small"
                  startIcon={<ContentCopyOutlinedIcon fontSize="small" />}
                  onClick={() =>
                    navigator.clipboard?.writeText(privateStoreUrl)
                  }
                >
                  Copy
                </Button>
                <Button
                  size="small"
                  startIcon={<QrCode2OutlinedIcon fontSize="small" />}
                  onClick={showQrCode}
                >
                  QR code
                </Button>
              </>
            ),
          }}
        />
      )}

      <FormControl fullWidth margin="normal">
        <InputLabel id="donations-enabled-label">Donations</InputLabel>
        <Select
          labelId="donations-enabled-label"
          label="Donations"
          value={form.acceptsDonations ? "enabled" : "disabled"}
          onChange={(e) =>
            dispatchForm({ type: "donations", value: e.target.value })
          }
        >
          <MenuItem value="disabled">Donations off</MenuItem>
          <MenuItem value="enabled">Accept donations</MenuItem>
        </Select>
      </FormControl>

      {form.acceptsDonations && (
        <FormControl fullWidth margin="normal" required>
          <InputLabel id="donation-reason-label">Donation reason</InputLabel>
          <Select
            labelId="donation-reason-label"
            label="Donation reason"
            value={form.donationReason}
            onChange={setField("donationReason")}
          >
            <MenuItem value="Community support">Community support</MenuItem>
            <MenuItem value="Keep our small business growing">
              Keep our small business growing
            </MenuItem>
            <MenuItem value="Fund a creative project">
              Fund a creative project
            </MenuItem>
            <MenuItem value="Support a charitable cause">
              Support a charitable cause
            </MenuItem>
            <MenuItem value="Help with emergency recovery">
              Help with emergency recovery
            </MenuItem>
          </Select>
        </FormControl>
      )}
    </div>
  );
}
