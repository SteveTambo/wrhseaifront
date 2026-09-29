// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
// storeManifest.js
//
// Per-store web app manifests, so that pinning a storefront pins the
// storefront.
//
// public/site.webmanifest sets "start_url": "/", and both Safari (16.4+)
// and Chrome launch a pinned app at start_url rather than at the page it
// was added from. Without this, a buyer who adds VIPWC to their home
// screen gets an icon that opens the WRHSE marketplace front page, under
// the WRHSE logo — the store they actually wanted is then two taps away,
// which is the whole convenience gone.
//
// So store pages point <link rel="manifest"> at /app.webmanifest with the
// store described in the query string (see useAppManifest.js), and this
// builds the JSON for it. The query string is what the page already knows,
// which is why this needs no database access and can be served identically
// by the Cloudflare Worker, server.js and the Vite dev middleware.
//
// Because those parameters arrive from a URL, they are treated as
// untrusted: `start` has to be a store route on this origin, `icon` has to
// be a Cloudinary upload, and the name is stripped and clamped. Anything
// else falls back to WRHSE's own values or is refused outright — an
// endpoint that reflected arbitrary input would let a crafted link put any
// name and picture into an install prompt on this domain.

export const STORE_MANIFEST_PATH = "/app.webmanifest";

// /store/<slug> and /store/private/<shareToken>, and nothing else: not a
// full URL, not a path with a query or a fragment, not `//evil.example`.
const STORE_PATH = /^\/store\/(?:private\/)?[A-Za-z0-9._~-]{1,128}$/;

const CLOUDINARY_PREFIX = "https://res.cloudinary.com/";
const CLOUDINARY_UPLOAD_MARKER = "/upload/";

// Home-screen labels are truncated by the OS at around a dozen characters;
// picking the cut here means an ellipsis rather than a hard chop.
const MAX_NAME = 60;
const MAX_SHORT_NAME = 12;

// The marketplace's own icons, from public/site.webmanifest. Used whenever
// a store has no usable logo, so the pin still gets a real icon instead of
// the browser's screenshot-of-the-page fallback.
const DEFAULT_ICONS = [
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
];

// c_pad rather than a crop: a store logo is usually wordmark-shaped, and
// filling a square with it would cut the ends off the name. f_png because
// a home-screen icon is decoded outside a normal page load, where f_auto's
// content negotiation isn't something to rely on.
function squareIcon(url, size) {
  const markerIndex = url.indexOf(CLOUDINARY_UPLOAD_MARKER);
  const splitAt = markerIndex + CLOUDINARY_UPLOAD_MARKER.length;
  return `${url.slice(0, splitAt)}w_${size},h_${size},c_pad,b_white,q_auto,f_png/${url.slice(splitAt)}`;
}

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

function cleanName(value) {
  if (!value) return null;
  // Cc catches the control characters and newlines; Cf catches the
  // invisible formatting ones, including the bidi overrides that can make
  // a name render as something other than what it says. An install prompt
  // is the last place to render either.
  const stripped = value
    .replace(/[\p{Cc}\p{Cf}]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!stripped) return null;
  return stripped.length > MAX_NAME
    ? stripped.slice(0, MAX_NAME).trim()
    : stripped;
}

function shortName(name) {
  if (name.length <= MAX_SHORT_NAME) return name;
  return `${name.slice(0, MAX_SHORT_NAME - 1).trim()}…`;
}

/**
 * The href a store page should point <link rel="manifest"> at, or null if
 * the store isn't loaded yet. `path` is the store's own route — the same
 * one useDocumentMeta gets — so a private store pins its share link.
 */
export function storeManifestHref({ path, name, logoUrl } = {}) {
  if (!path || !STORE_PATH.test(path)) return null;
  const params = new URLSearchParams({ start: path });
  if (name) params.set("name", name);
  if (logoUrl) params.set("icon", logoUrl);
  return `${STORE_MANIFEST_PATH}?${params.toString()}`;
}

/**
 * The manifest object for those parameters, or null when `start` isn't a
 * store route — callers answer that with a 404 rather than a default
 * manifest, since a request that far off is a mistake worth seeing.
 *
 * `params` is a URLSearchParams (or anything else with .get).
 */
export function buildStoreManifest(params) {
  const start = params.get("start");
  if (!start || !STORE_PATH.test(start)) return null;

  const name = cleanName(params.get("name")) || "WRHSE";

  return {
    // Distinct per store, so a buyer can pin several storefronts and the
    // browser treats each as its own installed app rather than repeatedly
    // re-installing one. Defaults to start_url when omitted, which would
    // be the same value — it is spelled out because that default is what
    // makes the whole scheme work, not an incidental.
    id: start,
    name,
    short_name: shortName(name),
    start_url: start,
    // The marketplace, not the store: a store page links out to product
    // pages, the cart and checkout, and a scope of the store alone would
    // kick every one of those out of the installed app and into a browser
    // tab mid-purchase.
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
// Short: a merchant renaming their store or changing their logo should not
// be pinned to the old one for long. The manifest is only fetched when a
// browser is considering an install, so this costs almost nothing.
export const STORE_MANIFEST_CACHE_CONTROL = "public, max-age=300";
