import { describe, it, expect } from "vitest";
import {
  netAmount,
  vatAmount,
  transactionFee,
  totalAmount,
  hbxAmount,
  consignmentItems,
  isConsignmentOrder,
  supplierBreakdown,
  totalSupplierAmount,
  paidAmountForOrder,
  singleAmountTotals,
  VAT_RATE,
  TRANSACTION_FEE_RATE,
  SUPPLIER_PAYOUT_RATE,
  USDC_TO_HBX_RATE,
  type CartProduct,
} from "./orderTotals";

const product = (overrides: Partial<CartProduct> = {}): CartProduct => ({
  id: 1,
  title: "Item",
  price: 10,
  quantity: 1,
  ...overrides,
});

describe("netAmount", () => {
  it("sums quantity × price across all items", () => {
    const products = [
      product({ price: 10, quantity: 2 }),
      product({ id: 2, price: 5, quantity: 3 }),
    ];
    expect(netAmount(products)).toBe(35);
  });

  it("returns 0 for an empty cart", () => {
    expect(netAmount([])).toBe(0);
  });
});

describe("vatAmount / transactionFee / totalAmount", () => {
  it("computes VAT as VAT_RATE of the net subtotal", () => {
    const products = [product({ price: 100, quantity: 1 })];
    expect(vatAmount(products)).toBeCloseTo(100 * VAT_RATE);
  });

  it("computes the transaction fee as TRANSACTION_FEE_RATE of the net subtotal", () => {
    const products = [product({ price: 100, quantity: 1 })];
    expect(transactionFee(products)).toBeCloseTo(100 * TRANSACTION_FEE_RATE);
  });

  it("totals net + VAT + fee", () => {
    const products = [product({ price: 100, quantity: 1 })];
    const expected = 100 + 100 * VAT_RATE + 100 * TRANSACTION_FEE_RATE;
    expect(totalAmount(products)).toBeCloseTo(expected);
  });
});

describe("hbxAmount", () => {
  it("returns null when no HBX rate is configured", () => {
    // In this test env VITE_USDC_TO_HBX_RATE is unset, so USDC_TO_HBX_RATE
    // resolves to NaN — hbxAmount must treat that as "not configured", not
    // silently return NaN as an amount.
    if (!(USDC_TO_HBX_RATE > 0)) {
      expect(hbxAmount([product({ price: 10, quantity: 1 })])).toBeNull();
    }
  });
});

describe("consignment helpers", () => {
  const consigned = product({
    id: 2,
    price: 20,
    quantity: 2,
    isConsignment: true,
    supplierWallet: "walletA",
  });
  const notConsigned = product({ id: 3, price: 5, quantity: 1 });
  const missingWallet = product({
    id: 4,
    price: 5,
    quantity: 1,
    isConsignment: true,
  });

  it("consignmentItems only includes items flagged AND carrying a supplier wallet", () => {
    const products = [consigned, notConsigned, missingWallet];
    expect(consignmentItems(products)).toEqual([consigned]);
  });

  it("isConsignmentOrder is false when nothing qualifies", () => {
    expect(isConsignmentOrder([notConsigned, missingWallet])).toBe(false);
  });

  it("isConsignmentOrder is true once at least one item qualifies", () => {
    expect(isConsignmentOrder([consigned, notConsigned])).toBe(true);
  });

  it("supplierBreakdown sums net amount per supplier wallet", () => {
    const secondForSameSupplier = product({
      id: 5,
      price: 10,
      quantity: 1,
      isConsignment: true,
      supplierWallet: "walletA",
    });
    const otherSupplier = product({
      id: 6,
      price: 100,
      quantity: 1,
      isConsignment: true,
      supplierWallet: "walletB",
    });
    const breakdown = supplierBreakdown([
      consigned,
      secondForSameSupplier,
      otherSupplier,
    ]);
    expect(breakdown.get("walletA")).toBe(40 + 10); // 2*20 + 1*10
    expect(breakdown.get("walletB")).toBe(100);
  });

  it("totalSupplierAmount applies SUPPLIER_PAYOUT_RATE to the summed net", () => {
    expect(totalSupplierAmount([consigned])).toBeCloseTo(
      40 * SUPPLIER_PAYOUT_RATE,
    );
  });

  it("totalSupplierAmount is 0 for a cart with no consignment items", () => {
    expect(totalSupplierAmount([notConsigned])).toBe(0);
  });
});

describe("paidAmountForOrder", () => {
  it("returns the USDC total as-is when paid in USDC", () => {
    expect(
      paidAmountForOrder({ paymentMethod: "USDC", totals: { total: 42 } }),
    ).toBe(42);
  });

  it("falls back to the USDC total when no HBX rate is configured, even if paymentMethod is HBX", () => {
    if (!(USDC_TO_HBX_RATE > 0)) {
      expect(
        paidAmountForOrder({ paymentMethod: "HBX", totals: { total: 42 } }),
      ).toBe(42);
    }
  });

  it("reports the amount the payment service recorded, not the bundle's rate", () => {
    // 11.76 USDC at the service's rate of 3 is 35.28 HBX, whatever rate this
    // bundle was built with.
    expect(
      paidAmountForOrder({
        paymentMethod: "HBX",
        totals: { total: 11.76 },
        paidAmount: 35.28,
      }),
    ).toBe(35.28);
  });

  it("ignores a paid amount that isn't a positive number", () => {
    for (const paidAmount of [0, -1, NaN, undefined]) {
      expect(
        paidAmountForOrder({
          paymentMethod: "USDC",
          totals: { total: 42 },
          paidAmount,
        }),
      ).toBe(42);
    }
  });

  it("treats a missing totals object as a zero total", () => {
    expect(paidAmountForOrder({ paymentMethod: "USDC" })).toBe(0);
  });
});

describe("singleAmountTotals", () => {
  it("prices the Agent Pro subscription with VAT and the fee: 5.88 USDC", () => {
    expect(singleAmountTotals(5, { vat: true })).toEqual({
      subtotal: 5,
      vat: 0.8,
      fee: 0.08,
      total: 5.88,
    });
  });

  it("adds only the fee to the store fee, the ad fee and a donation", () => {
    expect(singleAmountTotals(150)).toEqual({
      subtotal: 150,
      vat: 0,
      fee: 2.4,
      total: 152.4,
    });
    expect(singleAmountTotals(5).total).toBe(5.08);
    expect(singleAmountTotals(10)).toEqual({
      subtotal: 10,
      vat: 0,
      fee: 0.16,
      total: 10.16,
    });
  });

  it("rounds the fee to the cent like the payment service", () => {
    expect(singleAmountTotals(7.77).fee).toBe(0.12);
    expect(singleAmountTotals(0.1).fee).toBe(0);
  });
});
