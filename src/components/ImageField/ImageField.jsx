// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { config } from "../../config";
import { TextField } from "@mui/material";
import UploadWidget from "../UploadWidget/UploadWidget";

const CLOUD_NAME = config.cloudinaryCloudName;
const UPLOAD_PRESET = config.cloudinaryUploadPreset;

// A URL field a merchant can either paste into directly (if the image is
// already hosted somewhere) or fill via the Cloudinary upload button —
// same "Upload image" widget ProductForm uses, just replacing a single
// string field instead of appending to an image array. Originally local to
// StoreProfileForm.jsx (logo/banner); pulled out here once CategoriesManager
// needed the exact same single-image edit UX for a category's image.
function ImageField({ label, helperText, value, onChange, folder }) {
  return (
    <div className="storeImageField">
      {label && <span className="storeImageFieldLabel">{label}</span>}

      {value && (
        <div className="storeImageFieldPreview">
          <img src={value} alt="" />
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label={`Remove ${label || "image"}`}
          >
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

export default ImageField;
