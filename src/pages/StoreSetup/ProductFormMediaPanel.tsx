import { IconBox } from "./ProductFormIcons";
import { useTranslation } from "../../i18n";
import "../../i18n/lazy";
import { config } from "../../config";
import UploadWidget from "../../components/UploadWidget/UploadWidget";
import type { Dispatch, SetStateAction } from "react";

// A skill that merchants install in their own AI agent to restyle a product
// photo in the WRHSE card style. Its README holds the install steps.
export const PHOTO_SKILL_URL =
  "https://github.com/SteveTambo/wrhseimageskill#readme";

const CLOUD_NAME = config.cloudinaryCloudName;
const UPLOAD_PRESET = config.cloudinaryUploadPreset;

interface ProductFormMediaPanelProps {
  images: string[];
  setImages: Dispatch<SetStateAction<string[]>>;
  setIsUploadingImage: (uploading: boolean) => void;
}

export default function ProductFormMediaPanel({
  images,
  setImages,
  setIsUploadingImage,
}: ProductFormMediaPanelProps) {
  const { t } = useTranslation();
  return (
    <div className="sideContainer">
      {images.length === 0 && (
        <div className="emptyPhotos">
          <span className="emptyPhotos__icon">
            <IconBox />
          </span>
          <p>{t("merchant.productFormMediaPanel.noPhotosYet")}</p>
          <span>{t("merchant.productFormMediaPanel.addUpToTwoClear")}</span>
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
            aria-label={t("merchant.productFormMediaPanel.removeImage")}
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
          onUpload={(url: string) =>
            setImages((previous) => [...previous, url])
          }
          onUploadStateChange={setIsUploadingImage}
          // With no URL field, hide the widget's "paste a URL above" hint.
          hasUrlFallback={false}
        />
      )}
      <p className="photoSkillHint">
        {t("merchant.productFormMediaPanel.wantPhotosInTheWrhse")}{" "}
        <a href={PHOTO_SKILL_URL} target="_blank" rel="noopener noreferrer">
          {t("merchant.productFormMediaPanel.seeHowToMakeThem")}
        </a>
      </p>
    </div>
  );
}
