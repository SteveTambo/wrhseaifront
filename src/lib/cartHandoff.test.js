// @ts-nocheck -- Existing JS/JSX pending incremental type migration.
import { describe, it, expect, vi } from "vitest";
import {
  CART_PARAM,
  decodeCart,
  encodeCart,
  takeCartFromUrl,
  withCartParam,
} from "./cartHandoff";

const ITEM = {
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
const encodeRaw = (value) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(value))))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");

describe("encodeCart / decodeCart", () => {
  it("round-trips a cart, dropping the description", () => {
    const expected = { ...ITEM };
    delete expected.desc;
    expect(decodeCart(encodeCart([ITEM]))).toEqual([expected]);
  });

  it("keeps non-ASCII titles intact", () => {
    expect(decodeCart(encodeCart([ITEM]))[0].title).toBe("Iced coffee ☕");
  });

  it("rejects values that aren't a cart", () => {
    expect(decodeCart("not base64 json!")).toBeNull();
    expect(decodeCart(encodeRaw({ id: 1 }))).toBeNull();
    expect(decodeCart(encodeRaw([]))).toBeNull();
  });

  it("drops items with invalid essentials and strips unknown or bad fields", () => {
    const items = decodeCart(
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
