import { config } from "../../config";
import { TextField } from "@mui/material";
import UploadWidget from "../UploadWidget/UploadWidget";

const CLOUD_NAME = config.cloudinaryCloudName;
const UPLOAD_PRESET = config.cloudinaryUploadPreset;

// Single-image field: paste a URL or upload through Cloudinary. Used for
// store logo/banner and category images.
/**
 * @param {{label?: string, helperText?: string, value: string, onChange: (value: string) => void, folder?: string}} props
 */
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
