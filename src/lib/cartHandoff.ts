// Carries the cart into a wallet's in-app browser. "Open in Phantom/Solflare"
// reopens the current page there (walletProviders.js), but that browser has
// its own storage, so the cart built in Safari or Chrome was left behind.
// The cart now travels in the reopened URL and is restored on arrival.
//
// Nothing here is trusted for payment: the API rebuilds every line item from
// its own catalog (price, consignment, supplier wallet) when the payment
// intent is created, so a tampered link can only change what the cart shows.

import { sanitizeSeatIds } from "./cinemaSeats";
import { isCartSize } from "./shoeSizes";
import i18n from "../i18n";
import { replaceCart } from "../redux/cartReducer";
import type { CartItem } from "../redux/cartReducer";

type CartHandoffWindow = {
  location: { href: string };
  history: {
    state?: unknown;
    replaceState: (
      data: unknown,
      unused: string,
      url?: string | URL | null,
    ) => void;
  };
};

type CartPersistor = {
  getState: () => { bootstrapped: boolean };
  subscribe: (listener: () => void) => () => void;
};

export const CART_PARAM = "cart";

// Browse deeplinks get long once encoded twice; past this the cart is left
// out and the old behaviour (connect first, then shop) applies.
const MAX_PARAM_LENGTH = 4000;
const MAX_ITEMS = 50;

const isId = (v: unknown): v is CartItem["id"] =>
  (typeof v === "string" && v.length > 0 && v.length <= 100) ||
  (typeof v === "number" && Number.isFinite(v));

const isShortString = (v: unknown, max = 300): v is string =>
  typeof v === "string" && v.length <= max;

const isStockCount = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 100000;

const isHttpUrl = (v: unknown): v is string =>
  isShortString(v, 1000) && /^https?:\/\//i.test(v);

const isSafeImageSource = (v: unknown): v is string =>
  isHttpUrl(v) ||
  (isShortString(v, 1000) &&
    v.length > 0 &&
    !v.startsWith("//") &&
    !/^[a-z][a-z\d+.-]*:/i.test(v));

function toBase64Url(text: string) {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function fromBase64Url(value: string) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4));
  return new TextDecoder().decode(
    Uint8Array.from(binary, (c) => c.charCodeAt(0)),
  );
}

// Description is dropped (display-only and the longest field).
function packItem(item: CartItem) {
  const packed = { ...item };
  delete packed.desc;
  return packed;
}

// Rebuilds one cart item from untrusted input, keeping only known fields of
// the right type. Returns null if the essentials are missing.
function unpackItem(raw: unknown): CartItem | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Record<string, unknown>;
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

  const strings = (value: unknown) =>
    Array.isArray(value)
      ? value.filter((entry) => isShortString(entry, 100)).slice(0, 20)
      : [];
  const ids = (value: unknown) =>
    Array.isArray(value) ? value.filter(isId).slice(0, 20) : [];
  const seatIds = sanitizeSeatIds(item.seatIds);
  const cinema = item.cinema;

  return {
    id,
    title,
    ...(isCartSize(item.size) ? { size: item.size } : {}),
    ...(isStockCount(item.sizeStock) ? { sizeStock: item.sizeStock } : {}),
    ...(isStockCount(item.productStock)
      ? { productStock: item.productStock }
      : {}),
    img: isSafeImageSource(item.img) ? item.img : undefined,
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
                        (cinema as Record<string, unknown>)[key],
                        500,
                      ),
                    )
                    .map((key) => [
                      key,
                      (cinema as Record<string, unknown>)[key],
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

export function encodeCart(products: CartItem[]) {
  return toBase64Url(JSON.stringify(products.map(packItem)));
}

// Returns the cart items, or null if the value isn't a valid cart.
export function decodeCart(
  value: string | null | undefined,
): CartItem[] | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(fromBase64Url(value));
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    const items = parsed
      .slice(0, MAX_ITEMS)
      .map(unpackItem)
      .filter((item): item is CartItem => item !== null);
    return items.length ? items : null;
  } catch {
    return null;
  }
}

// `href` with the cart added, or unchanged if the cart is empty or too big.
export function withCartParam(href: string, products: CartItem[]) {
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
  win: CartHandoffWindow | undefined = typeof window === "undefined"
    ? undefined
    : window,
): CartItem[] | null {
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
export function restoreHandedOffCart({
  store,
  persistor,
  win,
}: {
  store?: { dispatch: (action: ReturnType<typeof replaceCart>) => unknown };
  persistor?: CartPersistor;
  win?: CartHandoffWindow;
} = {}): CartItem[] | null {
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
