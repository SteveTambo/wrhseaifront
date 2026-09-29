// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
// Adds a resize transform to Cloudinary URLs so a 3000px upload isn't sent
// to a 200px card. Non-Cloudinary URLs (pasted by merchants) are returned
// unchanged.
const CLOUDINARY_UPLOAD_MARKER = "/upload/";

// width: the rendered CSS width, doubled for high-DPI screens. Cloudinary's
// w_ is a pixel cap.
export function cloudinaryUrl(url, width) {
  if (!url || !width) return url;

  const markerIndex = url.indexOf(CLOUDINARY_UPLOAD_MARKER);
  if (!url.includes("res.cloudinary.com") || markerIndex === -1) return url;

  const splitAt = markerIndex + CLOUDINARY_UPLOAD_MARKER.length;
  return `${url.slice(0, splitAt)}w_${Math.round(width)},q_auto,f_auto/${url.slice(splitAt)}`;
}
