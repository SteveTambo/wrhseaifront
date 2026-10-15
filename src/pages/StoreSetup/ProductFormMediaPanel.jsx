import { IconBox } from "./ProductFormIcons";
import { config } from "../../config";
import UploadWidget from "../../components/UploadWidget/UploadWidget";

const CLOUD_NAME = config.cloudinaryCloudName;
const UPLOAD_PRESET = config.cloudinaryUploadPreset;

/** @param {{images: string[], setImages: import("react").Dispatch<import("react").SetStateAction<string[]>>, setIsUploadingImage: (uploading: boolean) => void}} props */
export default function ProductFormMediaPanel({
  images,
  setImages,
  setIsUploadingImage,
}) {
  return (
    <div className="sideContainer">
      {images.length === 0 && (
        <div className="emptyPhotos">
          <span className="emptyPhotos__icon">
            <IconBox />
          </span>
          <p>No photos yet</p>
          <span>Add up to two clear shots of the product.</span>
        </div>
      )}
      {images.map((src, index) => (
        <div className="imageThumb" key={index}>
          <img src={src} alt="" />
          <button
            type="button"
            onClick={() =>
              setImages((previous) => previous.filter((_, i) => i !== index))
            }
            aria-label="Remove image"
          >
            ×
          </button>
        </div>
      ))}
      {UPLOAD_PRESET && images.length < 2 && (
        <UploadWidget
          uwConfig={{
            multiple: false,
            cloudName: CLOUD_NAME,
            uploadPreset: UPLOAD_PRESET,
            folder: "wrhse-products",
            clientAllowedFormats: ["image"],
          }}
          onUpload={(/** @type {string} */ url) =>
            setImages((previous) => [...previous, url])
          }
          onUploadStateChange={setIsUploadingImage}
          // With no URL field, hide the widget's "paste a URL above" hint.
          hasUrlFallback={false}
        />
      )}
    </div>
  );
}
