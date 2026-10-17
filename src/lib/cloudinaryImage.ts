// Adds a resize transform to Cloudinary URLs so a 3000px upload isn't sent
// to a 200px card. Non-Cloudinary URLs (pasted by merchants) are returned
// unchanged.
const CLOUDINARY_UPLOAD_MARKER = "/upload/";

// width: the rendered CSS width, doubled for high-DPI screens. Cloudinary's
// w_ is a pixel cap.
export function cloudinaryUrl(
  url: string,
  width: number | null | undefined,
): string;
export function cloudinaryUrl(
  url: null | undefined,
  width: number | null | undefined,
): undefined;
export function cloudinaryUrl(
  url: string | null | undefined,
  width: number | null | undefined,
): string | undefined;
export function cloudinaryUrl(
  url: string | null | undefined,
  width: number | null | undefined,
): string | undefined {
  if (!url) return undefined;
  if (!width) return url;

  const markerIndex = url.indexOf(CLOUDINARY_UPLOAD_MARKER);
  if (!url.includes("res.cloudinary.com") || markerIndex === -1) return url;

  const splitAt = markerIndex + CLOUDINARY_UPLOAD_MARKER.length;
  return `${url.slice(0, splitAt)}w_${Math.round(width)},q_auto,f_auto/${url.slice(splitAt)}`;
}

/**
 * Build a responsive srcSet for Cloudinary images. Leave pasted/non-Cloudinary
 * URLs on the plain `src` fallback instead of listing the same URL at every
 * width, which would make browser candidate selection misleading.
 * @param {string | undefined | null} url
 * @param {number[]} widths
 */
export function cloudinarySrcSet(
  url: string | null | undefined,
  widths: number[],
): string | undefined {
  if (!url || !Array.isArray(widths) || widths.length < 2) return undefined;

  const candidates = [
    ...new Set(widths.map((width) => Math.round(width))),
  ].sort((a, b) => a - b);
  const urls = candidates.map((width) => cloudinaryUrl(url, width));
  if (urls.some((candidate) => candidate === url) || new Set(urls).size < 2)
    return undefined;

  return candidates
    .map((width, index) => `${urls[index]} ${width}w`)
    .join(", ");
}
