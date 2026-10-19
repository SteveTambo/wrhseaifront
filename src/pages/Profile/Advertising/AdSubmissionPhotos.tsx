import type { RefObject } from "react";
import { useTranslation } from "../../../i18n";
import { cloudinaryUrl } from "../../../lib/cloudinaryImage";
import PhotoCropper from "./PhotoCropper";
import type { AdvertisingConfig } from "../../../api/advertisingApi";
import type { AdSubmissionPhoto } from "./useAdSubmissionActions";

interface Props {
  image: AdvertisingConfig["image"];
  maxPhotos: number;
  photos: AdSubmissionPhoto[];
  cropFile: File | null;
  inputRef: RefObject<HTMLInputElement>;
  onChoose: (file: File | undefined) => void;
  onCancelCrop: () => void;
  onCropDone: (photo: AdSubmissionPhoto) => void;
  onRemove: (index: number) => void;
}

export default function AdSubmissionPhotos(props: Props) {
  const {
    image,
    maxPhotos,
    photos,
    cropFile,
    inputRef,
    onChoose,
    onCancelCrop,
    onCropDone,
    onRemove,
  } = props;
  const { t } = useTranslation();
  const full = photos.length >= maxPhotos;

  return (
    <section className="adPanel">
      <h3>
        {t("ads.photosHeading", { count: photos.length, max: maxPhotos })}
      </h3>
      {cropFile ? (
        <PhotoCropper
          file={cropFile}
          onCancel={onCancelCrop}
          onDone={onCropDone}
        />
      ) : (
        <>
          <button
            type="button"
            className="adDrop"
            onClick={() => inputRef.current?.click()}
            disabled={full}
          >
            <span>{full ? t("ads.photoLimit") : t("ads.addPhoto")}</span>
            <small>
              {t("ads.photoFormats", {
                width: image.width,
                height: image.height,
              })}
            </small>
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              onChoose(file);
            }}
            aria-label={t("ads.choosePhoto")}
          />
        </>
      )}
      {photos.length > 0 && (
        <div className="adPhotoGrid">
          {photos.map((photo, index) => (
            <figure key={photo.url} className="adPhotoCard">
              <img
                src={cloudinaryUrl(photo.preview || photo.url, 400)}
                alt={t("ads.selectedAlt", {
                  index: index + 1,
                  total: photos.length,
                })}
              />
              <figcaption>
                <button
                  type="button"
                  className="adLink"
                  onClick={() => onRemove(index)}
                >
                  {t("ads.remove")}
                </button>
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </section>
  );
}
