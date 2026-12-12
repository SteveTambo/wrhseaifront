import i18n from "../i18n";
import { config } from "../config";
import { uploadMerchantImage } from "../api/imageUpload";

// Cropping and uploading homepage advertising photos. The API accepts exactly
// AD_WIDTH × AD_HEIGHT (wrhseapi lib/advertising.ts), so the browser cuts the
// merchant's original to that size before paying, and what is uploaded is the
// file the admin reviews and the homepage shows.
export const AD_WIDTH = 1600;
export const AD_HEIGHT = 1896;
export const AD_MAX_SOURCE_BYTES = 15 * 1024 * 1024;
export const AD_SOURCE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;
// Below this many source pixels across the crop, 1600 wide would be a blur.
export const AD_MIN_CROP_SOURCE_WIDTH = 1200;

export interface CropGeometryOptions {
  imgW: number;
  imgH: number;
  frameW: number;
  frameH: number;
  zoom?: number;
  ox?: number;
  oy?: number;
}

export interface CropSource {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CropGeometry {
  scale: number;
  ox: number;
  oy: number;
  source: CropSource;
}

/**
 * Where a crop frame sits on an image. The image covers the frame at zoom 1
 * and the offset is where its top-left corner sits relative to the frame's, so
 * it is always ≤ 0 and never leaves a gap.
 * @returns the clamped offset and the source rectangle in image pixels.
 */
export function cropGeometry({
  imgW,
  imgH,
  frameW,
  frameH,
  zoom = 1,
  ox = 0,
  oy = 0,
}: CropGeometryOptions): CropGeometry {
  const scale = Math.max(frameW / imgW, frameH / imgH) * Math.max(1, zoom);
  const minX = frameW - imgW * scale;
  const minY = frameH - imgH * scale;
  const x = Math.min(0, Math.max(minX, ox));
  const y = Math.min(0, Math.max(minY, oy));
  return {
    scale,
    ox: x,
    oy: y,
    source: {
      x: -x / scale,
      y: -y / scale,
      width: frameW / scale,
      height: frameH / scale,
    },
  };
}

export function validateSourceFile(
  file: Pick<File, "type" | "size"> | null | undefined,
): string | null {
  if (!file) return i18n.t("ads.file.choose");
  if (!AD_SOURCE_TYPES.some((type) => type === file.type))
    return i18n.t("ads.file.type");
  if (file.size > AD_MAX_SOURCE_BYTES) return i18n.t("ads.file.size");
  return null;
}

/** Cuts the source rectangle out of the image at the standard size, as a JPEG. */
export function renderCrop(
  image: HTMLImageElement,
  source: CropSource,
): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = AD_WIDTH;
  canvas.height = AD_HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) return Promise.reject(new Error(i18n.t("ads.file.prepare")));
  context.drawImage(
    image,
    source.x,
    source.y,
    source.width,
    source.height,
    0,
    0,
    AD_WIDTH,
    AD_HEIGHT,
  );
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new Error(i18n.t("ads.file.prepare"))),
      "image/jpeg",
      0.92,
    ),
  );
}

export const canUploadAdPhotos = (): boolean => Boolean(config.apiUrl);

/** Uploads the cropped file through the authenticated WRHSE API. */
export async function uploadAdPhoto(
  blob: Blob,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  try {
    return await uploadMerchantImage(blob, "advertising", fetchImpl);
  } catch (error) {
    if (error instanceof Error && error.message) throw error;
    throw new Error(i18n.t("ads.uploadFailed"));
  }
}
