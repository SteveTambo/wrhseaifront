// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
// Product/store images are uploaded straight to Cloudinary as plain URL
// strings (see UploadWidget.jsx) and, until now, rendered with that raw
// secure_url everywhere — a photo uploaded at, say, 3000px wide was sent
// to a 200px-wide product card at full resolution, on every card, on
// every page load. Cloudinary can resize/reformat on the fly by URL, so
// this inserts that transform rather than requiring a re-upload.
//
// A merchant can also paste an arbitrary image URL instead of using the
// widget (UploadWidget's "paste a URL above" fallback) — those aren't
// Cloudinary URLs and can't take a transform segment, so this has to
// leave anything that isn't recognizably a Cloudinary upload URL alone.
const CLOUDINARY_UPLOAD_MARKER = "/upload/";

// width: the image's actual rendered CSS width — pass 2x that for a
// crisp result on high-DPI screens, since Cloudinary's `w_` is a hard
// pixel cap, not a CSS size.
export function cloudinaryUrl(url, width) {
  if (!url || !width) return url;

  const markerIndex = url.indexOf(CLOUDINARY_UPLOAD_MARKER);
  if (!url.includes("res.cloudinary.com") || markerIndex === -1) return url;

  const splitAt = markerIndex + CLOUDINARY_UPLOAD_MARKER.length;
  return `${url.slice(0, splitAt)}w_${Math.round(width)},q_auto,f_auto/${url.slice(splitAt)}`;
}
