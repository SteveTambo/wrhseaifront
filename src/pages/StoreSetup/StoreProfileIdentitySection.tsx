import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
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
          <span className="storeProfileEyebrow">01 / Identity</span>
          <h3>Your store, at a glance</h3>
          <p>Give buyers a name to remember and a reason to visit.</p>
        </div>
        <TextField
          fullWidth
          margin="normal"
          label="Store name"
          value={form.name}
          onChange={setField("name")}
          required
        />
        <TextField
          fullWidth
          margin="normal"
          label="Description"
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
          <span className="storeProfileEyebrow">02 / Visual identity</span>
          <h3>Make it yours</h3>
          <p>Bring your storefront to life with a logo and cover image.</p>
        </div>
        <div className="storeProfileMediaGrid">
          <div className="storeProfileMedia storeProfileMedia--logo">
            <ImageField
              label="Logo"
              helperText="A square image works best."
              value={form.logoUrl}
              onChange={setValue("logoUrl")}
              folder="wrhse-stores/logos"
            />
          </div>
          <div className="storeProfileMedia storeProfileMedia--banner">
            <ImageField
              label="Banner"
              helperText="A wide image shown at the top of your store page."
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
