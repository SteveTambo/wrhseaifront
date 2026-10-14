// @ts-nocheck
// Carries the cart into a wallet's in-app browser. "Open in Phantom/Solflare"
// reopens the current page there (walletProviders.js), but that browser has
// its own storage, so the cart built in Safari or Chrome was left behind.
// The cart now travels in the reopened URL and is restored on arrival.
//
// Nothing here is trusted for payment: the API rebuilds every line item from
// its own catalog (price, consignment, supplier wallet) when the payment
// intent is created, so a tampered link can only change what the cart shows.

import { sanitizeSeatIds } from "./cinemaSeats";
import { replaceCart } from "../redux/cartReducer";

export const CART_PARAM = "cart";

// Browse deeplinks get long once encoded twice; past this the cart is left
// out and the old behaviour (connect first, then shop) applies.
const MAX_PARAM_LENGTH = 4000;
const MAX_ITEMS = 50;

const isId = (v) =>
  (typeof v === "string" && v.length > 0 && v.length <= 100) ||
  (typeof v === "number" && Number.isFinite(v));
const isShortString = (v, max = 300) =>
  typeof v === "string" && v.length <= max;
const isHttpUrl = (v) => isShortString(v, 1000) && /^https?:\/\//i.test(v);

function toBase64Url(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function fromBase64Url(value) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4));
  return new TextDecoder().decode(
    Uint8Array.from(binary, (c) => c.charCodeAt(0)),
  );
}

// Description is dropped (display-only and the longest field).
function packItem(item) {
  const packed = { ...item };
  delete packed.desc;
  return packed;
}

// Rebuilds one cart item from untrusted input, keeping only known fields of
// the right type. Returns null if the essentials are missing.
function unpackItem(raw) {
  if (!raw || typeof raw !== "object") return null;
  const { id, title, price, quantity } = raw;
  if (!isId(id) || !isShortString(title) || !title) return null;
  if (typeof price !== "number" || !Number.isFinite(price) || price < 0)
    return null;
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999)
    return null;

  const strings = (v) =>
    Array.isArray(v) ? v.filter((s) => isShortString(s, 100)).slice(0, 20) : [];
  const ids = (v) => (Array.isArray(v) ? v.filter(isId).slice(0, 20) : []);

  return {
    id,
    title,
    img: isHttpUrl(raw.img) ? raw.img : undefined,
    price,
    eventStage: isShortString(raw.eventStage, 100) ? raw.eventStage : null,
    ...(raw.admissionKind === "CINEMA"
      ? {
          admissionKind: "CINEMA",
          cinema:
            raw.admissionKind === "CINEMA" &&
            raw.cinema &&
            typeof raw.cinema === "object"
              ? Object.fromEntries(
                  [
                    "id",
                    "movieTitle",
                    "auditorium",
                    "venueAddress",
                    "timezone",
                    "startsAt",
                    "endsAt",
                    "salesCloseAt",
                    "admissionOpensAt",
                    "admissionClosesAt",
                  ]
                    .filter((key) => isShortString(raw.cinema[key], 500))
                    .map((key) => [key, raw.cinema[key]]),
                )
              : null,
        }
      : {}),
    ...(raw.admissionKind === "CINEMA" && sanitizeSeatIds(raw.seatIds).length
      ? { seatIds: sanitizeSeatIds(raw.seatIds) }
      : {}),
    isConsignment: raw.isConsignment === true,
    supplierWallet: isShortString(raw.supplierWallet, 64)
      ? raw.supplierWallet
      : null,
    // A seated item is its seats; the count cannot disagree with them.
    quantity:
      raw.admissionKind === "CINEMA" && sanitizeSeatIds(raw.seatIds).length
        ? sanitizeSeatIds(raw.seatIds).length
        : quantity,
    ...(Array.isArray(raw.acceptedPaymentMethods)
      ? { acceptedPaymentMethods: strings(raw.acceptedPaymentMethods) }
      : {}),
    tenantSlug: isShortString(raw.tenantSlug, 100) ? raw.tenantSlug : null,
    areaIds: ids(raw.areaIds),
    ...(Array.isArray(raw.areaSlugs) && raw.areaSlugs.length
      ? { areaSlugs: strings(raw.areaSlugs) }
      : {}),
  };
}

export function encodeCart(products) {
  return toBase64Url(JSON.stringify(products.map(packItem)));
}

// Returns the cart items, or null if the value isn't a valid cart.
export function decodeCart(value) {
  try {
    const parsed = JSON.parse(fromBase64Url(value));
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    const items = parsed.slice(0, MAX_ITEMS).map(unpackItem).filter(Boolean);
    return items.length ? items : null;
  } catch {
    return null;
  }
}

// `href` with the cart added, or unchanged if the cart is empty or too big.
export function withCartParam(href, products) {
  if (!Array.isArray(products) || products.length === 0) return href;
  const encoded = encodeCart(products);
  if (encoded.length > MAX_PARAM_LENGTH) return href;
  const url = new URL(href);
  url.searchParams.set(CART_PARAM, encoded);
  return url.toString();
}

// Reads the cart from the current URL and removes the parameter, so a reload
// or a shared link doesn't restore it again. Returns null when there is none.
export function takeCartFromUrl(
  win = typeof window === "undefined" ? undefined : window,
) {
  if (!win) return null;
  const url = new URL(win.location.href);
  const value = url.searchParams.get(CART_PARAM);
  if (value == null) return null;
  url.searchParams.delete(CART_PARAM);
  win.history.replaceState(win.history.state, "", url.toString());
  return decodeCart(value);
}

// Applies a handed-off cart once redux-persist has loaded this browser's saved
// state, which would otherwise overwrite it. Returns the items applied, or null.
export function restoreHandedOffCart({ store, persistor, win } = {}) {
  const items = takeCartFromUrl(win);
  if (!items) return null;
  const apply = () => store.dispatch(replaceCart(items));
  if (!persistor || persistor.getState().bootstrapped) {
    apply();
  } else {
    const unsubscribe = persistor.subscribe(() => {
      if (!persistor.getState().bootstrapped) return;
      unsubscribe();
      apply();
    });
  }
  return items;
}
