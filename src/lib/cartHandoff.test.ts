import { describe, it, expect, vi } from "vitest";
import {
  CART_PARAM,
  decodeCart,
  encodeCart,
  restoreHandedOffCart,
  takeCartFromUrl,
  withCartParam,
} from "./cartHandoff";
import type { CartItem } from "../redux/cartReducer";

const ITEM: CartItem = {
  id: "prod_1",
  title: "Iced coffee ☕",
  desc: "A long description that is display-only",
  img: "https://res.cloudinary.com/demo/coffee.jpg",
  price: 3.5,
  eventStage: null,
  isConsignment: false,
  supplierWallet: null,
  quantity: 2,
  acceptedPaymentMethods: ["USDC", "HBX"],
  tenantSlug: "habix-technoogies",
  areaIds: [4],
  areaSlugs: ["food"],
};

// Encodes arbitrary JSON the same way encodeCart does, without its packing.
const encodeRaw = (value: unknown) => {
  const serialized = JSON.stringify(value);
  if (serialized === undefined)
    throw new Error("Value is not JSON serializable");
  return btoa(String.fromCharCode(...new TextEncoder().encode(serialized)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
};

const decodeCartRequired = (value: string) => {
  const items = decodeCart(value);
  if (!items) throw new Error("Expected a valid cart");
  return items;
};

describe("encodeCart / decodeCart", () => {
  it("round-trips a cart, dropping the description", () => {
    const expected = { ...ITEM };
    delete expected.desc;
    expect(decodeCart(encodeCart([ITEM]))).toEqual([expected]);
  });

  it("keeps non-ASCII titles intact", () => {
    expect(decodeCartRequired(encodeCart([ITEM]))[0].title).toBe(
      "Iced coffee ☕",
    );
  });

  it("keeps safe relative image paths", () => {
    const relative = decodeCartRequired(
      encodeRaw([{ ...ITEM, img: "/images/products/shoe.webp" }]),
    );
    expect(relative[0].img).toBe("/images/products/shoe.webp");
  });

  it("rejects values that aren't a cart", () => {
    expect(decodeCart("not base64 json!")).toBeNull();
    expect(decodeCart(encodeRaw({ id: 1 }))).toBeNull();
    expect(decodeCart(encodeRaw([]))).toBeNull();
  });

  it("drops items with invalid essentials and strips unknown or bad fields", () => {
    const items = decodeCartRequired(
      encodeRaw([
        { ...ITEM, quantity: 0 },
        { ...ITEM, id: "prod_2", price: -1 },
        { ...ITEM, id: "prod_3", img: "javascript:alert(1)", injected: "x" },
      ]),
    );
    expect(items).toHaveLength(1);
    expect(items[0].id).toBe("prod_3");
    expect(items[0].img).toBeUndefined();
    expect(items[0]).not.toHaveProperty("injected");
  });
});

describe("shoe sizes", () => {
  it.each(["S", "EU 42", "UK 8", "US 8.5", "26.5 cm"])(
    "keeps the size %s through the handoff",
    (size) => {
      const items = decodeCart(encodeCart([{ ...ITEM, size }]));
      expect(items?.[0].size).toBe(size);
    },
  );

  it("drops a size the checkout would not accept", () => {
    const items = decodeCart(encodeCart([{ ...ITEM, size: "EU 99" }]));
    expect(items?.[0].size).toBeUndefined();
  });
});

describe("withCartParam", () => {
  const PAGE = "https://www.wrhse.top/products/7?ref=home";

  it("adds the cart to the URL, keeping existing parameters", () => {
    const url = new URL(withCartParam(PAGE, [ITEM]));
    expect(url.searchParams.get("ref")).toBe("home");
    expect(decodeCart(url.searchParams.get(CART_PARAM))).toHaveLength(1);
  });

  it("leaves the URL alone for an empty cart", () => {
    expect(withCartParam(PAGE, [])).toBe(PAGE);
  });

  it("leaves the URL alone when the cart is too big to carry", () => {
    const big = Array.from({ length: 40 }, (_, i) => ({
      ...ITEM,
      id: `prod_${i}`,
    }));
    expect(withCartParam(PAGE, big)).toBe(PAGE);
  });
});

describe("takeCartFromUrl", () => {
  it("returns the cart and removes the parameter from the address bar", () => {
    const replaceState = vi.fn();
    const win = {
      location: {
        href: withCartParam("https://www.wrhse.top/cart?x=1", [ITEM]),
      },
      history: { state: null, replaceState },
    };
    expect(takeCartFromUrl(win)).toHaveLength(1);
    expect(replaceState).toHaveBeenCalledWith(
      null,
      "",
      "https://www.wrhse.top/cart?x=1",
    );
  });

  it("does nothing without the parameter", () => {
    const replaceState = vi.fn();
    const win = {
      location: { href: "https://www.wrhse.top/" },
      history: { replaceState },
    };
    expect(takeCartFromUrl(win)).toBeNull();
    expect(replaceState).not.toHaveBeenCalled();
  });
});

describe("restoreHandedOffCart", () => {
  const winWithCart = () => ({
    location: { href: withCartParam("https://www.wrhse.top/", [ITEM]) },
    history: { state: null, replaceState: vi.fn() },
  });
  const persistorAt = (bootstrapped: boolean) => {
    const listeners: Array<() => void> = [];
    const state = { bootstrapped };
    return {
      getState: () => state,
      subscribe: vi.fn((fn: () => void) => {
        listeners.push(fn);
        return vi.fn(() => listeners.splice(listeners.indexOf(fn), 1));
      }),
      finish() {
        state.bootstrapped = true;
        [...listeners].forEach((fn) => fn());
      },
    };
  };

  it("applies the cart at once when saved state has already loaded", () => {
    const store = { dispatch: vi.fn() };
    restoreHandedOffCart({
      store,
      persistor: persistorAt(true),
      win: winWithCart(),
    });
    expect(store.dispatch).toHaveBeenCalledWith(
      expect.objectContaining({ type: "cart/replaceCart" }),
    );
  });

  it("waits for saved state to load, so it isn't overwritten", () => {
    const store = { dispatch: vi.fn() };
    const persistor = persistorAt(false);
    restoreHandedOffCart({ store, persistor, win: winWithCart() });
    expect(store.dispatch).not.toHaveBeenCalled();

    persistor.finish();
    expect(store.dispatch).toHaveBeenCalledTimes(1);
    expect(store.dispatch.mock.calls[0][0].payload[0].id).toBe("prod_1");
  });

  it("does nothing when the URL has no cart", () => {
    const store = { dispatch: vi.fn() };
    const win = {
      location: { href: "https://www.wrhse.top/" },
      history: { replaceState: vi.fn() },
    };
    expect(
      restoreHandedOffCart({ store, persistor: persistorAt(true), win }),
    ).toBeNull();
    expect(store.dispatch).not.toHaveBeenCalled();
  });
});
