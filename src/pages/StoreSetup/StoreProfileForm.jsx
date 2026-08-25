import React, { useEffect, useState } from "react";
import {
  Alert,
  Button,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  TextField,
} from "@mui/material";
import { fetchAreas } from "../../api/marketplaceApi";
import { fetchMyStoreProfile, setMyStoreProfile } from "../../api/storeProfileApi";
import UploadWidget from "../../components/UploadWidget/UploadWidget";

const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

// A URL field a merchant can either paste into directly (if the image is
// already hosted somewhere) or fill via the Cloudinary upload button —
// same "Upload image" widget ProductForm uses, just replacing a single
// string field instead of appending to an image array.
function ImageField({ label, helperText, value, onChange, folder }) {
  return (
    <div className="storeImageField">
      <span className="storeImageFieldLabel">{label}</span>

      {value && (
        <div className="storeImageFieldPreview">
          <img src={value} alt="" />
          <button type="button" onClick={() => onChange("")} aria-label={`Remove ${label}`}>
            ×
          </button>
        </div>
      )}

      <div className="storeImageFieldRow">
        <TextField
          fullWidth
          size="small"
          placeholder="Paste an image URL, or upload one"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        {UPLOAD_PRESET && (
          <UploadWidget
            uwConfig={{
              multiple: false,
              cloudName: CLOUD_NAME,
              uploadPreset: UPLOAD_PRESET,
              folder,
              clientAllowedFormats: ["image"],
            }}
            onUpload={onChange}
          />
        )}
      </div>
      {helperText && <span className="fieldHint">{helperText}</span>}
    </div>
  );
}

// Sets the tenant's public marketplace profile — which Area it appears
// under (Fashion Merch / Accessories / ...), display name, description,
// logo/banner. Distinct from AccountPayments (payments key) and from
// Products/Categories (the catalog itself) — this is purely "how this
// store shows up when a buyer browses the marketplace."
// onSaved (optional) fires with the saved store object right after a
// successful save — lets the onboarding wizard advance to the next step
// without a second round trip to re-check "is this done yet." hideIntro
// (optional) drops this component's own heading/description — used when
// the onboarding wizard's StepCard already provides that framing, so the
// two don't stack redundantly.
const StoreProfileForm = ({ onSaved, hideIntro }) => {
  const [areas, setAreas] = useState([]);
  const [form, setForm] = useState({
    name: "",
    description: "",
    logoUrl: "",
    bannerUrl: "",
    areaSlug: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    Promise.all([fetchAreas(), fetchMyStoreProfile()])
      .then(([areaList, myStore]) => {
        setAreas(areaList);
        if (myStore) {
          setForm({
            name: myStore.name || "",
            description: myStore.description || "",
            logoUrl: myStore.logoUrl || "",
            bannerUrl: myStore.bannerUrl || "",
            areaSlug: myStore.area?.slug || "",
          });
        } else if (areaList.length > 0) {
          setForm((f) => ({ ...f, areaSlug: areaList[0].slug }));
        }
      })
      .catch(() => setError("Could not load your store profile."))
      .finally(() => setLoading(false));
  }, []);

  const setField = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  const setValue = (field) => (value) => setForm((f) => ({ ...f, [field]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      const saved = await setMyStoreProfile(form);
      setSuccess("Store profile saved.");
      onSaved?.(saved);
    } catch (err) {
      setError(err?.response?.data?.message || "Could not save your store profile.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <CircularProgress size={28} />;
  }

  return (
    <div className="storeSetupPanel">
      {!hideIntro && (
        <>
          <h2>Store Profile</h2>
          <p>This is how your store appears when buyers browse the marketplace.</p>
        </>
      )}

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}
      {success && (
        <Alert severity="success" sx={{ mb: 2 }}>
          {success}
        </Alert>
      )}

      {!UPLOAD_PRESET && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Image upload isn't configured yet (VITE_CLOUDINARY_UPLOAD_PRESET is missing) — you can
          still paste image URLs directly below.
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="storeSetupForm">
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

        <ImageField
          label="Logo"
          helperText="A square image works best."
          value={form.logoUrl}
          onChange={setValue("logoUrl")}
          folder="wrhse-stores/logos"
        />
        <ImageField
          label="Banner"
          helperText="A wide image shown at the top of your store page."
          value={form.bannerUrl}
          onChange={setValue("bannerUrl")}
          folder="wrhse-stores/banners"
        />

        <FormControl fullWidth margin="normal">
          <InputLabel id="area-label">Area</InputLabel>
          <Select
            labelId="area-label"
            label="Area"
            value={form.areaSlug}
            onChange={setField("areaSlug")}
            required
          >
            {areas.map((area) => (
              <MenuItem key={area.id} value={area.slug}>
                {area.name}
              </MenuItem>
            ))}
          </Select>
        </FormControl>

        <Button type="submit" variant="contained" sx={{ mt: 3 }} disabled={saving}>
          {saving ? <CircularProgress size={22} /> : "Save changes"}
        </Button>
      </form>
    </div>
  );
};

export default StoreProfileForm;
