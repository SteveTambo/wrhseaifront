import { TextField } from "@mui/material";
import UploadWidget from "../UploadWidget/UploadWidget";

const PURPOSE_BY_FOLDER: Record<
  string,
  "category" | "store_logo" | "store_banner"
> = {
  "wrhse-categories": "category",
  "wrhse-stores/logos": "store_logo",
  "wrhse-stores/banners": "store_banner",
};

// Single-image field: paste a URL or upload through Cloudinary. Used for
// store logo/banner and category images.
function ImageField({
  label,
  helperText,
  value,
  onChange,
  folder,
}: {
  label?: string;
  helperText?: string;
  value: string;
  onChange: (value: string) => void;
  folder?: string;
}) {
  const uploadPurpose = PURPOSE_BY_FOLDER[folder || "wrhse-categories"];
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
        {uploadPurpose && (
          <UploadWidget purpose={uploadPurpose} onUpload={onChange} />
        )}
      </div>
      {helperText && <span className="fieldHint">{helperText}</span>}
    </div>
  );
}

export default ImageField;
