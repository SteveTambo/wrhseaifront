// @ts-nocheck
import { config } from "../config";

// Cropping and uploading homepage advertising photos. The API accepts exactly
// AD_WIDTH × AD_HEIGHT (wrhseapi lib/advertising.ts), so the browser cuts the
// merchant's original to that size before paying, and what is uploaded is the
// file the admin reviews and the homepage shows.
export const AD_WIDTH = 1600;
export const AD_HEIGHT = 1896;
export const AD_MAX_SOURCE_BYTES = 15 * 1024 * 1024;
export const AD_SOURCE_TYPES = ["image/jpeg", "image/png", "image/webp"];
// Below this many source pixels across the crop, 1600 wide would be a blur.
export const AD_MIN_CROP_SOURCE_WIDTH = 1200;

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
}) {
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

export function validateSourceFile(file) {
  if (!file) return "Choose a photo.";
  if (!AD_SOURCE_TYPES.includes(file.type))
    return "Photos must be JPEG, PNG or WebP.";
  if (file.size > AD_MAX_SOURCE_BYTES)
    return "That file is over 15 MB. Choose a smaller one.";
  return null;
}

/** Cuts the source rectangle out of the image at the standard size, as a JPEG. */
export function renderCrop(image, source) {
  const canvas = document.createElement("canvas");
  canvas.width = AD_WIDTH;
  canvas.height = AD_HEIGHT;
  const context = canvas.getContext("2d");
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
        blob
          ? resolve(blob)
          : reject(new Error("Could not prepare the photo.")),
      "image/jpeg",
      0.92,
    ),
  );
}

export const canUploadAdPhotos = () =>
  Boolean(config.cloudinaryCloudName && config.cloudinaryUploadPreset);

/** Uploads the cropped file to Cloudinary (unsigned) and returns its delivery URL. */
export async function uploadAdPhoto(blob, fetchImpl = fetch) {
  const form = new FormData();
  form.append("file", blob);
  form.append("upload_preset", config.cloudinaryUploadPreset);
  const response = await fetchImpl(
    `https://api.cloudinary.com/v1_1/${config.cloudinaryCloudName}/image/upload`,
    { method: "POST", body: form },
  );
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.secure_url) {
    throw new Error(
      result?.error?.message || "The upload failed. Please try again.",
    );
  }
  return result.secure_url;
}
