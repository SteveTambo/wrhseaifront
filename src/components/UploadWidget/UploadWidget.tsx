import { useRef, useState } from "react";
import {
  uploadMerchantImage,
  type MerchantImagePurpose,
} from "../../api/imageUpload";
import "./UploadWidget.scss";

function UploadWidget({
  purpose,
  onUpload,
  onUploadStateChange,
  hasUrlFallback = true,
}: {
  purpose: MerchantImagePurpose;
  onUpload: (url: string) => void;
  onUploadStateChange?: (isUploading: boolean) => void;
  hasUrlFallback?: boolean;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const upload = async (file?: File) => {
    if (!file) return;
    setError("");
    setUploading(true);
    onUploadStateChange?.(true);
    try {
      onUpload(await uploadMerchantImage(file, purpose));
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Image upload failed.",
      );
    } finally {
      setUploading(false);
      onUploadStateChange?.(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <span>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
        aria-label="Choose image"
        hidden
        onChange={(event) => void upload(event.currentTarget.files?.[0])}
      />
      <button
        type="button"
        className="uploadWidgetButton"
        onClick={() => fileInputRef.current?.click()}
        disabled={uploading}
      >
        {uploading ? "Uploading…" : "Upload image"}
      </button>
      {error && (
        <span className="uploadWidgetUnavailable" role="alert">
          {error}
          {hasUrlFallback ? " You can also paste an image URL." : ""}
        </span>
      )}
    </span>
  );
}

export default UploadWidget;
