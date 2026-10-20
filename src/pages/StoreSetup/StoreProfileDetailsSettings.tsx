import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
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
  const { t } = useTranslation();
  return (
    <section className="storeProfileCard">
      <div className="storeProfileCardHeading">
        <span className="storeEditorGraphic" aria-hidden="true">
          <VisibilityOutlinedIcon />
        </span>
        <span className="storeProfileEyebrow">
          {t("merchant.storeProfileDetailsSettings.t04Visibility")}
        </span>
        <h3>{t("merchant.storeProfileDetailsSettings.howBuyersFindYou")}</h3>
        <p>
          {t(
            "merchant.storeProfileDetailsSettings.manageMarketplaceDiscoveryAndAccess",
          )}
        </p>
      </div>
      <FormControl fullWidth margin="normal">
        <InputLabel id="store-visibility-label">
          {t("merchant.storeProfileDetailsSettings.storeVisibility")}
        </InputLabel>
        <Select
          labelId="store-visibility-label"
          label={t("merchant.storeProfileDetailsSettings.storeVisibility")}
          value={form.isPublic ? "public" : "private"}
          // Disabled until the store exists (privately). The API enforces this too.
          disabled={!store}
          onChange={(e) =>
            dispatchForm({ type: "visibility", value: e.target.value })
          }
        >
          <MenuItem value="public">
            {t(
              "merchant.storeProfileDetailsSettings.publicShowInMarketplaceAreas",
            )}
          </MenuItem>
          <MenuItem value="private">
            {t(
              "merchant.storeProfileDetailsSettings.privateOnlyPeopleWithYour",
            )}
          </MenuItem>
        </Select>
        <FormHelperText>
          {store
            ? visibilityHint
            : t(
                "merchant.storeProfileDetailsSettings.newStoresStartPrivateYou",
              )}
        </FormHelperText>
      </FormControl>

      {storeLink && (
        <div className="storeProfilePrivateAccess">
          <TextField
            fullWidth
            margin="normal"
            label={
              storeLink.kind === "public"
                ? t("merchant.storeProfileDetailsSettings.storeLink")
                : t("merchant.storeProfileDetailsSettings.privateStoreLink")
            }
            value={storeLink.url}
            helperText={
              storeLink.kind === "public"
                ? t(
                    "merchant.storeProfileDetailsSettings.anyoneCanOpenYourStore",
                  )
                : t(
                    "merchant.storeProfileDetailsSettings.shareThisUniqueLinkWith",
                  )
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
                          ? t(
                              "merchant.storeProfileDetailsSettings.storeLinkCopied",
                            )
                          : t(
                              "merchant.storeProfileDetailsSettings.privateStoreLinkCopied",
                            ),
                        "success",
                      ),
                    () =>
                      showToast(
                        t(
                          "merchant.storeProfileDetailsSettings.couldnTCopyTheLink",
                        ),
                        "error",
                      ),
                  )
              }
            >
              {t("merchant.storeProfileDetailsSettings.copy")}
            </Button>
            <Button
              type="button"
              variant="outlined"
              startIcon={<QrCode2OutlinedIcon fontSize="small" />}
              onClick={showQrCode}
            >
              {t("merchant.storeProfileDetailsSettings.qrCode")}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

function DonationSettings({
  form,
  dispatchForm,
  setField,
}: Pick<
  StoreProfileDetailsSettingsProps,
  "form" | "dispatchForm" | "setField"
>) {
  const { t } = useTranslation();
  return (
    <section className="storeProfileCard">
      <div className="storeProfileCardHeading">
        <span className="storeEditorGraphic" aria-hidden="true">
          <FavoriteBorderOutlinedIcon />
        </span>
        <span className="storeProfileEyebrow">
          {t("merchant.storeProfileDetailsSettings.t05Support")}
        </span>
        <h3>{t("merchant.storeProfileDetailsSettings.aLittleSupportGoesA")}</h3>
        <p>
          {t(
            "merchant.storeProfileDetailsSettings.letVisitorsContributeToYour",
          )}
        </p>
      </div>
      <FormControl fullWidth margin="normal">
        <InputLabel id="donations-enabled-label">
          {t("merchant.storeProfileDetailsSettings.donations")}
        </InputLabel>
        <Select
          labelId="donations-enabled-label"
          label={t("merchant.storeProfileDetailsSettings.donations")}
          value={form.acceptsDonations ? "enabled" : "disabled"}
          onChange={(e) =>
            dispatchForm({ type: "donations", value: e.target.value })
          }
        >
          <MenuItem value="disabled">
            {t("merchant.storeProfileDetailsSettings.donationsOff")}
          </MenuItem>
          <MenuItem value="enabled">
            {t("merchant.storeProfileDetailsSettings.acceptDonations")}
          </MenuItem>
        </Select>
      </FormControl>

      {form.acceptsDonations && (
        <FormControl fullWidth margin="normal" required>
          <InputLabel id="donation-reason-label">
            {t("merchant.storeProfileDetailsSettings.donationReason")}
          </InputLabel>
          <Select
            labelId="donation-reason-label"
            label={t("merchant.storeProfileDetailsSettings.donationReason")}
            value={form.donationReason}
            onChange={setField("donationReason")}
          >
            <MenuItem value="Community support">
              {t("merchant.storeProfileDetailsSettings.communitySupport")}
            </MenuItem>
            <MenuItem value="Keep our small business growing">
              {t(
                "merchant.storeProfileDetailsSettings.keepOurSmallBusinessGrowing",
              )}
            </MenuItem>
            <MenuItem value="Fund a creative project">
              {t("merchant.storeProfileDetailsSettings.fundACreativeProject")}
            </MenuItem>
            <MenuItem value="Support a charitable cause">
              {t(
                "merchant.storeProfileDetailsSettings.supportACharitableCause",
              )}
            </MenuItem>
            <MenuItem value="Help with emergency recovery">
              {t(
                "merchant.storeProfileDetailsSettings.helpWithEmergencyRecovery",
              )}
            </MenuItem>
          </Select>
        </FormControl>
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
  const { t } = useTranslation();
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
            <span className="storeProfileEyebrow">
              {t("merchant.storeProfileDetailsSettings.t03Shipping")}
            </span>
            <h3>{t("merchant.storeProfileDetailsSettings.whereYouDeliver")}</h3>
            <p>
              {t(
                "merchant.storeProfileDetailsSettings.chooseTheReachThatWorks",
              )}
            </p>
          </div>
          <FormControl fullWidth margin="normal">
            <InputLabel id="shipping-scope-label">
              {t("merchant.storeProfileDetailsSettings.shipping")}
            </InputLabel>
            <Select
              labelId="shipping-scope-label"
              label={t("merchant.storeProfileDetailsSettings.shipping")}
              value={form.shippingScope}
              onChange={(e) =>
                dispatchForm({
                  type: "shipping-scope",
                  value: e.target.value,
                })
              }
              required
            >
              <MenuItem value="LOCAL">
                {t("merchant.storeProfileDetailsSettings.localOneCountryOnly")}
              </MenuItem>
              <MenuItem value="GLOBAL">
                {t("merchant.storeProfileDetailsSettings.globalAll")}{" "}
                {supportedCountries.length}{" "}
                {t("merchant.storeProfileDetailsSettings.countriesWrhseServes")}
              </MenuItem>
            </Select>
          </FormControl>

          {form.shippingScope === "LOCAL" && (
            <FormControl fullWidth margin="normal">
              <InputLabel id="shipping-country-label">
                {t("merchant.storeProfileDetailsSettings.country")}
              </InputLabel>
              <Select
                labelId="shipping-country-label"
                label={t("merchant.storeProfileDetailsSettings.country")}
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
      <DonationSettings
        form={form}
        dispatchForm={dispatchForm}
        setField={setField}
      />
    </div>
  );
}
