import { config } from "../config";

export type MerchantImagePurpose =
  | "product"
  | "category"
  | "subcategory"
  | "store_logo"
  | "store_banner"
  | "advertising";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]);

export async function uploadMerchantImage(
  file: File | Blob,
  purpose: MerchantImagePurpose,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  if (
    !IMAGE_TYPES.has(file.type) ||
    file.size === 0 ||
    file.size > MAX_IMAGE_BYTES
  ) {
    throw new Error("Choose a supported image no larger than 5 MB.");
  }
  if (!config.apiUrl) throw new Error("Image uploads are not configured.");
  const url = `${config.apiUrl.replace(/\/+$/, "")}/images?purpose=${encodeURIComponent(purpose)}`;
  const response = await fetchImpl(url, {
    method: "POST",
    credentials: "include",
    headers: {
      "content-type": file.type,
      "x-file-name": file instanceof File ? file.name : "advertising-photo.jpg",
    },
    body: file,
  });
  const result: unknown = await response.json().catch(() => null);
  const payload =
    result && typeof result === "object"
      ? (result as {
          imageUrl?: unknown;
          error?: string | { message?: unknown };
        })
      : null;
  if (!response.ok || typeof payload?.imageUrl !== "string") {
    const message =
      typeof payload?.error === "string"
        ? payload.error
        : typeof payload?.error?.message === "string"
          ? payload.error.message
          : "Image upload failed. Please try again.";
    throw new Error(message);
  }
  return payload.imageUrl;
}
