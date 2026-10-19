// @ts-check
// Carries the cart into a wallet's in-app browser. "Open in Phantom/Solflare"
// reopens the current page there (walletProviders.js), but that browser has
// its own storage, so the cart built in Safari or Chrome was left behind.
// The cart now travels in the reopened URL and is restored on arrival.
//
// Nothing here is trusted for payment: the API rebuilds every line item from
// its own catalog (price, consignment, supplier wallet) when the payment
// intent is created, so a tampered link can only change what the cart shows.

import { sanitizeSeatIds } from "./cinemaSeats";
import i18n from "../i18n";
import { replaceCart } from "../redux/cartReducer";

/**
 * @typedef {import("../redux/cartReducer").CartItem} CartItem
 */
/**
 * @typedef {{
 *   location: { href: string },
 *   history: {
 *     state?: unknown,
 *     replaceState: (data: unknown, unused: string, url?: string | URL | null) => void
 *   }
 * }} CartHandoffWindow
 */
/**
 * @typedef {{
 *   getState: () => { bootstrapped: boolean },
 *   subscribe: (listener: () => void) => () => void
 * }} CartPersistor
 */

export const CART_PARAM = "cart";

// Browse deeplinks get long once encoded twice; past this the cart is left
// out and the old behaviour (connect first, then shop) applies.
const MAX_PARAM_LENGTH = 4000;
const MAX_ITEMS = 50;

/** @param {unknown} v @returns {v is CartItem["id"]} */
const isId = (v) =>
  (typeof v === "string" && v.length > 0 && v.length <= 100) ||
  (typeof v === "number" && Number.isFinite(v));

/** @param {unknown} v @param {number} [max] @returns {v is string} */
const isShortString = (v, max = 300) =>
  typeof v === "string" && v.length <= max;

/** @param {unknown} v @returns {v is string} */
const isHttpUrl = (v) => isShortString(v, 1000) && /^https?:\/\//i.test(v);

/** @param {string} text */
function toBase64Url(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

/** @param {string} value */
function fromBase64Url(value) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4));
  return new TextDecoder().decode(
    Uint8Array.from(binary, (c) => c.charCodeAt(0)),
  );
}

// Description is dropped (display-only and the longest field).
/** @param {CartItem} item */
function packItem(item) {
  const packed = { ...item };
  delete packed.desc;
  return packed;
}

// Rebuilds one cart item from untrusted input, keeping only known fields of
// the right type. Returns null if the essentials are missing.
/** @param {unknown} raw @returns {CartItem | null} */
function unpackItem(raw) {
  if (!raw || typeof raw !== "object") return null;
  const item = /** @type {Record<string, unknown>} */ (raw);
  const { id, title, price, quantity } = item;
  if (!isId(id) || !isShortString(title) || !title) return null;
  if (typeof price !== "number" || !Number.isFinite(price) || price < 0)
    return null;
  if (
    typeof quantity !== "number" ||
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > 999
  )
    return null;

  /** @param {unknown} value */
  const strings = (value) =>
    Array.isArray(value)
      ? value.filter((entry) => isShortString(entry, 100)).slice(0, 20)
      : [];
  /** @param {unknown} value */
  const ids = (value) =>
    Array.isArray(value) ? value.filter(isId).slice(0, 20) : [];
  const seatIds = sanitizeSeatIds(item.seatIds);
  const cinema = item.cinema;

  return {
    id,
    title,
    ...(typeof item.size === "string" &&
    ["S", "M", "L", "XL", "XXL"].includes(item.size)
      ? { size: item.size }
      : {}),
    img: isHttpUrl(item.img) ? item.img : undefined,
    price,
    eventStage: isShortString(item.eventStage, 100) ? item.eventStage : null,
    ...(item.admissionKind === "CINEMA"
      ? {
          admissionKind: "CINEMA",
          cinema:
            cinema !== null && typeof cinema === "object"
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
                    .filter((key) =>
                      isShortString(
                        /** @type {Record<string, unknown>} */ (cinema)[key],
                        500,
                      ),
                    )
                    .map((key) => [
                      key,
                      /** @type {Record<string, unknown>} */ (cinema)[key],
                    ]),
                )
              : null,
        }
      : {}),
    ...(item.admissionKind === "CINEMA" && seatIds.length ? { seatIds } : {}),
    isConsignment: item.isConsignment === true,
    supplierWallet: isShortString(item.supplierWallet, 64)
      ? item.supplierWallet
      : null,
    // A seated item is its seats; the count cannot disagree with them.
    quantity:
      item.admissionKind === "CINEMA" && seatIds.length
        ? seatIds.length
        : quantity,
    ...(Array.isArray(item.acceptedPaymentMethods)
      ? { acceptedPaymentMethods: strings(item.acceptedPaymentMethods) }
      : {}),
    tenantSlug: isShortString(item.tenantSlug, 100) ? item.tenantSlug : null,
    areaIds: ids(item.areaIds),
    ...(Array.isArray(item.areaSlugs) && item.areaSlugs.length
      ? { areaSlugs: strings(item.areaSlugs) }
      : {}),
  };
}

/** @param {CartItem[]} products */
export function encodeCart(products) {
  return toBase64Url(JSON.stringify(products.map(packItem)));
}

// Returns the cart items, or null if the value isn't a valid cart.
/** @param {string | null | undefined} value @returns {CartItem[] | null} */
export function decodeCart(value) {
  if (!value) return null;
  try {
    const parsed = JSON.parse(fromBase64Url(value));
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    const items = parsed
      .slice(0, MAX_ITEMS)
      .map(unpackItem)
      .filter((item) => item !== null);
    return items.length ? items : null;
  } catch {
    return null;
  }
}

// `href` with the cart added, or unchanged if the cart is empty or too big.
/** @param {string} href @param {CartItem[]} products */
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
/** @param {CartHandoffWindow | undefined} [win] @returns {CartItem[] | null} */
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
/**
 * @param {{
 *   store?: { dispatch: (action: ReturnType<typeof replaceCart>) => unknown },
 *   persistor?: CartPersistor,
 *   win?: CartHandoffWindow
 * }} [options]
 * @returns {CartItem[] | null}
 */
export function restoreHandedOffCart({ store, persistor, win } = {}) {
  const items = takeCartFromUrl(win);
  if (!items) return null;
  if (!store) throw new Error(i18n.t("ui.cartHandoff.aReduxStoreIsRequired"));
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
