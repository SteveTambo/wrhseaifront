// @ts-check
// Per-store web app manifests, so pinning a store opens that store.
// site.webmanifest starts at "/", and browsers open pinned apps at
// start_url, not the page they were added from.
//
// Store pages point <link rel="manifest"> at /app.webmanifest with the
// store details in the query string (useAppManifest.js), so no database
// lookup is needed. Those params are untrusted: `start` must be a store
// route, `icon` a Cloudinary upload, and the name is sanitised. Otherwise
// a crafted link could put any name and icon into an install prompt.

export const STORE_MANIFEST_PATH = "/app.webmanifest";

/**
 * @typedef {{
 *   src: string,
 *   sizes: string,
 *   type: "image/png",
 *   purpose: "any" | "maskable"
 * }} StoreManifestIcon
 */

/**
 * @typedef {{
 *   id: string,
 *   name: string,
 *   short_name: string,
 *   start_url: string,
 *   scope: string,
 *   display: "standalone",
 *   orientation: "portrait",
 *   background_color: "#ffffff",
 *   theme_color: "#000000",
 *   icons: StoreManifestIcon[]
 * }} StoreManifest
 */

// Only /store/<slug> or /store/private/<token>; no full URLs, queries or
// protocol-relative paths.
const STORE_PATH =
  /^\/store\/(?:private\/)?(?!\.{1,2}$)[A-Za-z0-9._~-]{1,128}$/;

const CLOUDINARY_PREFIX = "https://res.cloudinary.com/";
const CLOUDINARY_UPLOAD_MARKER = "/upload/";

// The OS truncates labels anyway; clamping here adds an ellipsis.
const MAX_NAME = 60;
const MAX_SHORT_NAME = 12;

// Marketplace icons (site.webmanifest), used when a store has no logo.
const DEFAULT_ICONS = /** @type {StoreManifestIcon[]} */ ([
  {
    src: "/icons/icon-192.png",
    sizes: "192x192",
    type: "image/png",
    purpose: "any",
  },
  {
    src: "/icons/icon-512.png",
    sizes: "512x512",
    type: "image/png",
    purpose: "any",
  },
  {
    src: "/icons/maskable-512.png",
    sizes: "512x512",
    type: "image/png",
    purpose: "maskable",
  },
]);

// c_pad keeps wide logos intact in a square. f_png because icons are
// decoded outside a normal page load, so f_auto isn't reliable.
/** @param {string} url @param {number} size */
function squareIcon(url, size) {
  const markerIndex = url.indexOf(CLOUDINARY_UPLOAD_MARKER);
  const splitAt = markerIndex + CLOUDINARY_UPLOAD_MARKER.length;
  return `${url.slice(0, splitAt)}w_${size},h_${size},c_pad,b_white,q_auto,f_png/${url.slice(splitAt)}`;
}

/** @param {string | null} icon @returns {StoreManifestIcon[]} */
function storeIcons(icon) {
  if (!icon || !icon.startsWith(CLOUDINARY_PREFIX)) return DEFAULT_ICONS;
  if (!icon.includes(CLOUDINARY_UPLOAD_MARKER)) return DEFAULT_ICONS;
  return [
    {
      src: squareIcon(icon, 192),
      sizes: "192x192",
      type: "image/png",
      purpose: "any",
    },
    {
      src: squareIcon(icon, 512),
      sizes: "512x512",
      type: "image/png",
      purpose: "any",
    },
    // The padding above leaves margin for a launcher's mask to eat.
    {
      src: squareIcon(icon, 512),
      sizes: "512x512",
      type: "image/png",
      purpose: "maskable",
    },
  ];
}

/** @param {string | null} value */
function cleanName(value) {
  if (!value) return null;
  // Cc: control characters and newlines. Cf: invisible formatting,
  // including bidi overrides that can disguise a name.
  const stripped = value
    .replace(/[\p{Cc}\p{Cf}]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!stripped) return null;
  return stripped.length > MAX_NAME
    ? stripped.slice(0, MAX_NAME).trim()
    : stripped;
}

/** @param {string} name */
function shortName(name) {
  if (name.length <= MAX_SHORT_NAME) return name;
  return `${name.slice(0, MAX_SHORT_NAME - 1).trim()}…`;
}

/**
 * href for the store page's manifest link, or null until the store loads.
 * `path` is the store's route, so private stores pin their share link.
 * @param {{ path?: string | null, name?: string | null, logoUrl?: string | null }} [options]
 * @returns {string | null}
 */
export function storeManifestHref({ path, name, logoUrl } = {}) {
  if (!path || !STORE_PATH.test(path)) return null;
  const params = new URLSearchParams({ start: path });
  if (name) params.set("name", name);
  if (logoUrl) params.set("icon", logoUrl);
  return `${STORE_MANIFEST_PATH}?${params.toString()}`;
}

/**
 * Manifest for these params, or null if `start` isn't a store route
 * (callers return 404).
 *
 * `params` is a URLSearchParams or anything with .get().
 * @param {Pick<URLSearchParams, "get">} params
 * @returns {StoreManifest | null}
 */
export function buildStoreManifest(params) {
  const start = params.get("start");
  if (!start || !STORE_PATH.test(start)) return null;

  const name = cleanName(params.get("name")) || "WRHSE";

  return {
    // One id per store so each pin is a separate installed app.
    id: start,
    name,
    short_name: shortName(name),
    start_url: start,
    // Whole site, so product pages and checkout stay inside the installed app.
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#000000",
    icons: storeIcons(params.get("icon")),
  };
}

// One place for the response shape the three servers share.
export const STORE_MANIFEST_CONTENT_TYPE =
  "application/manifest+json; charset=utf-8";
// Short cache so logo and name changes reach pins quickly.
export const STORE_MANIFEST_CACHE_CONTROL = "public, max-age=300";
