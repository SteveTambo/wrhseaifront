import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import PaletteOutlinedIcon from "@mui/icons-material/PaletteOutlined";
import { TextField } from "@mui/material";
import ImageField from "../../components/ImageField/ImageField";
import type { ChangeEvent } from "react";
import type { StoreProfileDraft } from "./useStoreProfileDraft";

interface StoreProfileIdentitySectionProps {
  form: StoreProfileDraft;
  setField: (
    field: "name" | "description",
  ) => (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
  setValue: (field: "logoUrl" | "bannerUrl") => (value: string) => void;
  hidden: boolean;
}

export default function StoreProfileIdentitySection({
  form,
  setField,
  setValue,
  hidden,
}: StoreProfileIdentitySectionProps) {
  const { t } = useTranslation();
  return (
    <section
      role="tabpanel"
      id="store-profile-details"
      aria-labelledby="store-profile-details-tab"
      hidden={hidden}
    >
      <div className="storeProfileCard">
        <div className="storeProfileCardHeading">
          <span className="storeEditorGraphic" aria-hidden="true">
            <StorefrontOutlinedIcon />
          </span>
          <span className="storeProfileEyebrow">
            {t("merchant.storeProfileIdentitySection.t01Identity")}
          </span>
          <h3>
            {t("merchant.storeProfileIdentitySection.yourStoreAtAGlance")}
          </h3>
          <p>{t("merchant.storeProfileIdentitySection.giveBuyersANameTo")}</p>
        </div>
        <TextField
          fullWidth
          margin="normal"
          label={t("merchant.storeProfileIdentitySection.storeName")}
          value={form.name}
          onChange={setField("name")}
          required
        />
        <TextField
          fullWidth
          margin="normal"
          label={t("merchant.storeProfileIdentitySection.description")}
          value={form.description}
          onChange={setField("description")}
          multiline
          minRows={3}
        />
      </div>
      <div className="storeProfileCard">
        <div className="storeProfileCardHeading">
          <span className="storeEditorGraphic" aria-hidden="true">
            <PaletteOutlinedIcon />
          </span>
          <span className="storeProfileEyebrow">
            {t("merchant.storeProfileIdentitySection.t02VisualIdentity")}
          </span>
          <h3>{t("merchant.storeProfileIdentitySection.makeItYours")}</h3>
          <p>
            {t(
              "merchant.storeProfileIdentitySection.bringYourStorefrontToLife",
            )}
          </p>
        </div>
        <div className="storeProfileMediaGrid">
          <div className="storeProfileMedia storeProfileMedia--logo">
            <ImageField
              label={t("merchant.storeProfileIdentitySection.logo")}
              helperText={t(
                "merchant.storeProfileIdentitySection.aSquareImageWorksBest",
              )}
              value={form.logoUrl}
              onChange={setValue("logoUrl")}
              folder="wrhse-stores/logos"
            />
          </div>
          <div className="storeProfileMedia storeProfileMedia--banner">
            <ImageField
              label={t("merchant.storeProfileIdentitySection.banner")}
              helperText={t(
                "merchant.storeProfileIdentitySection.aWideImageShownAt",
              )}
              value={form.bannerUrl}
              onChange={setValue("bannerUrl")}
              folder="wrhse-stores/banners"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
