import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import FavoriteBorderOutlinedIcon from "@mui/icons-material/FavoriteBorderOutlined";
import { showToast } from "../../lib/toastStore";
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
import type { SelectChangeEvent } from "@mui/material/Select";
import type {
  StoreProfileAction,
  StoreProfileDraft,
} from "./useStoreProfileDraft";

type StoreProfileDetailsSettingsProps = {
  profileTab: "details" | "areas";
  form: StoreProfileDraft;
  dispatchForm: (action: StoreProfileAction) => void;
  setField: (
    field: "country" | "donationReason",
  ) => (event: SelectChangeEvent<string>) => void;
  store: object | null;
  visibilityHint: string;
  storeLink: { kind: "public" | "private"; url: string } | null;
  showQrCode: () => void;
  supportedCountries: string[];
  getCountryName: (code: string) => string;
};

type VisibilitySettingsProps = Pick<
  StoreProfileDetailsSettingsProps,
  | "form"
  | "store"
  | "visibilityHint"
  | "storeLink"
  | "showQrCode"
  | "dispatchForm"
>;

function VisibilitySettings({
  form,
  store,
  visibilityHint,
  storeLink,
  showQrCode,
  dispatchForm,
}: VisibilitySettingsProps) {
  return (
    <section className="storeProfileCard">
      <div className="storeProfileCardHeading">
        <span className="storeEditorGraphic" aria-hidden="true">
          <VisibilityOutlinedIcon />
        </span>
        <span className="storeProfileEyebrow">04 / Visibility</span>
        <h3>How buyers find you</h3>
        <p>Manage marketplace discovery and access to your store.</p>
      </div>
      <FormControl fullWidth margin="normal">
        <InputLabel id="store-visibility-label">Store visibility</InputLabel>
        <Select
          labelId="store-visibility-label"
          label="Store visibility"
          value={form.isPublic ? "public" : "private"}
          // Disabled until the store exists (privately). The API enforces this too.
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

      {storeLink && (
        <div className="storeProfilePrivateAccess">
          <TextField
            fullWidth
            margin="normal"
            label={
              storeLink.kind === "public" ? "Store link" : "Private store link"
            }
            value={storeLink.url}
            helperText={
              storeLink.kind === "public"
                ? "Anyone can open your store with this link. Share it, or print the QR code for your stall or poster."
                : "Share this unique link with people you want to visit your store."
            }
            InputProps={{ readOnly: true }}
          />
          <div className="storeProfileShareActions">
            <Button
              type="button"
              variant="outlined"
              startIcon={<ContentCopyOutlinedIcon fontSize="small" />}
              onClick={() =>
                // Clipboard access can be missing or refused (insecure
                // origin, permissions), so say what happened either way.
                Promise.resolve()
                  .then(() => navigator.clipboard.writeText(storeLink.url))
                  .then(
                    () =>
                      showToast(
                        storeLink.kind === "public"
                          ? "Store link copied."
                          : "Private store link copied.",
                        "success",
                      ),
                    () =>
                      showToast(
                        "Couldn't copy the link. Select it and copy it instead.",
                        "error",
                      ),
                  )
              }
            >
              Copy
            </Button>
            <Button
              type="button"
              variant="outlined"
              startIcon={<QrCode2OutlinedIcon fontSize="small" />}
              onClick={showQrCode}
            >
              QR code
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

export default function StoreProfileDetailsSettings({
  profileTab,
  form,
  dispatchForm,
  setField,
  store,
  visibilityHint,
  storeLink,
  showQrCode,
  supportedCountries,
  getCountryName,
}: StoreProfileDetailsSettingsProps) {
  return (
    <div
      className="storeProfileDetailsSettings"
      hidden={profileTab !== "details"}
    >
      <div className="storeProfileSettingsGrid">
        <section className="storeProfileCard">
          <div className="storeProfileCardHeading">
            <span className="storeEditorGraphic" aria-hidden="true">
              <LocalShippingOutlinedIcon />
            </span>
            <span className="storeProfileEyebrow">03 / Shipping</span>
            <h3>Where you deliver</h3>
            <p>Choose the reach that works for your business.</p>
          </div>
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
        </section>
        <VisibilitySettings
          form={form}
          store={store}
          visibilityHint={visibilityHint}
          storeLink={storeLink}
          showQrCode={showQrCode}
          dispatchForm={dispatchForm}
        />
      </div>
      <section className="storeProfileCard">
        <div className="storeProfileCardHeading">
          <span className="storeEditorGraphic" aria-hidden="true">
            <FavoriteBorderOutlinedIcon />
          </span>
          <span className="storeProfileEyebrow">05 / Support</span>
          <h3>A little support goes a long way</h3>
          <p>
            Let visitors contribute to your business or a cause you care about.
          </p>
        </div>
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
      </section>
    </div>
  );
}
