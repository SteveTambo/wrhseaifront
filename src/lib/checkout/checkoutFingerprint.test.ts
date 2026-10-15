import { describe, expect, it } from "vitest";
import {
  cents,
  checkoutFingerprint,
  type CheckoutFingerprintProduct,
} from "./checkoutFingerprint";

const products = [
  { id: 2, title: "Shirt", quantity: 1, price: 12.345 },
  { id: 1, title: "Ticket", quantity: 2, price: "4.50", seatIds: ["B2", "A1"] },
];
type Product = CheckoutFingerprintProduct;
const customer = { name: "A Buyer", email: "buyer@example.com" };

describe("checkoutFingerprint", () => {
  it("normalizes item and seat order while retaining prices in cents", () => {
    const fingerprint = checkoutFingerprint(products, customer, "KE", "USDC");
    const reordered = checkoutFingerprint(
      [products[1], { ...products[0] }].map((item) =>
        item.id === 1 ? { ...item, seatIds: ["A1", "B2"] } : item,
      ),
      customer,
      "KE",
      "USDC",
    );

    expect(reordered).toBe(fingerprint);
    expect(JSON.parse(fingerprint).items[1].price).toBe(1235);
  });

  it.each([
    ["product id", (items: Product[]) => [{ ...items[0], id: 3 }, items[1]]],
    [
      "product title",
      (items: Product[]) => [{ ...items[0], title: "New shirt" }, items[1]],
    ],
    [
      "quantity",
      (items: Product[]) => [{ ...items[0], quantity: 2 }, items[1]],
    ],
    ["price", (items: Product[]) => [{ ...items[0], price: 13 }, items[1]]],
    [
      "seats",
      (items: Product[]) => [items[0], { ...items[1], seatIds: ["B3"] }],
    ],
  ])("changes when %s changes", (_label, change) => {
    expect(
      checkoutFingerprint(change(products), customer, "KE", "USDC"),
    ).not.toBe(checkoutFingerprint(products, customer, "KE", "USDC"));
  });

  it("changes when customer, country, payment method, or wallet changes", () => {
    const original = checkoutFingerprint(
      products,
      customer,
      "KE",
      "USDC",
      "wallet-a",
    );
    expect(
      checkoutFingerprint(
        products,
        { ...customer, name: "Other" },
        "KE",
        "USDC",
        "wallet-a",
      ),
    ).not.toBe(original);
    expect(
      checkoutFingerprint(products, customer, "UG", "USDC", "wallet-a"),
    ).not.toBe(original);
    expect(
      checkoutFingerprint(products, customer, "KE", "HBX", "wallet-a"),
    ).not.toBe(original);
    expect(
      checkoutFingerprint(products, customer, "KE", "USDC", "wallet-b"),
    ).not.toBe(original);
  });
});

describe("cents", () => {
  it("rounds amounts to the nearest cent", () => {
    expect(cents(12.345)).toBe(1235);
    expect(cents("4.50")).toBe(450);
  });
});
