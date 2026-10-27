import { config } from "../config";

// VAT and the transaction fee are global on the payment service, so they
// can be mirrored here for the checkout summary. Everything else (wallets,
// mints, payout rates) is per-tenant and resolved server-side when the
// transaction is built.
export const VAT_RATE = 0.16; // 16% VAT, remitted to the (global) government wallet
export const TRANSACTION_FEE_RATE = 0.016; // 1.6% of the pre-VAT subtotal
export const USDC_TO_HBX_RATE = Number(config.usdcToHbxRate);
// Display estimate only; the real split uses the tenant's configured rate.
export const SUPPLIER_PAYOUT_RATE = 0.7;
// ─────────────────────────────────────────────────────────────────────────────

export interface CartProduct {
  id: number | string;
  title: string;
  size?: string;
  price: number;
  quantity: number;
  isConsignment?: boolean;
  supplierWallet?: string | null;
}

interface ConsignmentCartProduct extends CartProduct {
  isConsignment: true;
  supplierWallet: string;
}

function toMinorUnits(value: number | string): number {
  const amount = Number(value);
  return Number.isFinite(amount) ? Math.round(amount * 100) : 0;
}

/** @param {number} value */
function fromMinorUnits(value: number): number {
  return value / 100;
}

/**
 * @typedef {Object} CartProduct
 * @property {number|string} id
 * @property {string} title
 * @property {number} price - unit price in USDC
 * @property {number} quantity
 * @property {boolean} [isConsignment]
 * @property {string|null} [supplierWallet]
 */

/**
 * Net subtotal before VAT.
 * @param {CartProduct[]} products
 * @returns {number}
 */
export function netAmount(products: CartProduct[]): number {
  let totalMinorUnits = 0;
  products.forEach((item) => {
    totalMinorUnits += toMinorUnits(item.price) * item.quantity;
  });
  return fromMinorUnits(totalMinorUnits);
}

/** VAT: 16% of the net subtotal.
 * @param {CartProduct[]} products
 * @returns {number}
 */
export function vatAmount(products: CartProduct[]): number {
  return fromMinorUnits(
    Math.round(toMinorUnits(netAmount(products)) * VAT_RATE),
  );
}

/**
 * Transaction fee: 1.6% of the net subtotal, paid by the buyer.
 * @param {CartProduct[]} products
 * @returns {number}
 */
export function transactionFee(products: CartProduct[]): number {
  return fromMinorUnits(
    Math.round(toMinorUnits(netAmount(products)) * TRANSACTION_FEE_RATE),
  );
}

/** Total paid by the buyer (net + VAT + fee), in USDC.
 * @param {CartProduct[]} products
 * @returns {number}
 */
export function totalAmount(products: CartProduct[]): number {
  return netAmount(products) + vatAmount(products) + transactionFee(products);
}

export interface PaymentTotals {
  subtotal: number;
  vat: number;
  fee: number;
  total: number;
}

/**
 * What a single-amount payment costs, as IVANA prices it: the transaction fee
 * always, VAT only when `vat` is set. The public store fee and donations take
 * no VAT; the advertising fee and the Agent Pro subscription do.
 */
export function singleAmountTotals(
  amount: number,
  { vat = false }: { vat?: boolean } = {},
): PaymentTotals {
  const minor = toMinorUnits(amount);
  const vatMinor = vat ? Math.round(minor * VAT_RATE) : 0;
  const feeMinor = Math.round(minor * TRANSACTION_FEE_RATE);
  return {
    subtotal: fromMinorUnits(minor),
    vat: fromMinorUnits(vatMinor),
    fee: fromMinorUnits(feeMinor),
    total: fromMinorUnits(minor + vatMinor + feeMinor),
  };
}

/**
 * @param {CartProduct[]} products
 * @returns {number|null} HBX amount, or null if no HBX rate is configured
 */
export function hbxAmount(products: CartProduct[]): number | null {
  return USDC_TO_HBX_RATE > 0 ? totalAmount(products) * USDC_TO_HBX_RATE : null;
}

// Consignment helpers. Cart items carry isConsignment and supplierWallet.

/** @param {CartProduct[]} products
 * @returns {CartProduct[]} */
export function consignmentItems(
  products: CartProduct[],
): ConsignmentCartProduct[] {
  return products.filter(
    (product): product is ConsignmentCartProduct =>
      product.isConsignment === true && Boolean(product.supplierWallet),
  );
}

/** @param {CartProduct[]} products
 * @returns {boolean} */
export function isConsignmentOrder(products: CartProduct[]): boolean {
  return consignmentItems(products).length > 0;
}

/**
 * Consignment net amount per supplier wallet, in USDC. Display estimate.
 * @param {CartProduct[]} products
 * @returns {Map<string, number>} supplierWallet -> netAmount
 */
export function supplierBreakdown(
  products: CartProduct[],
): Map<string, number> {
  const map = new Map<string, number>();
  consignmentItems(products).forEach((p) => {
    const itemNet = fromMinorUnits(toMinorUnits(p.price) * p.quantity);
    map.set(p.supplierWallet, (map.get(p.supplierWallet) || 0) + itemNet);
  });
  return map;
}

/**
 * Estimated supplier payout total, in USDC. Display only; the server
 * computes the real split.
 * @param {CartProduct[]} products
 * @returns {number}
 */
export function totalSupplierAmount(products: CartProduct[]): number {
  let total = 0;
  supplierBreakdown(products).forEach((net) => {
    total += fromMinorUnits(
      Math.round(toMinorUnits(net) * SUPPLIER_PAYOUT_RATE),
    );
  });
  return total;
}

/**
 * What the buyer paid, in the currency they paid in. The amount the payment
 * service reported (`paidAmount`) wins: it uses the rate it applied, which the
 * bundle's rate can differ from. Without it (an order recovered after a
 * reload) the total is converted at the bundle's rate, which is an estimate.
 * @param {{ totals?: { total?: number }, paymentMethod?: string, paidAmount?: number }} order
 * @returns {number}
 */
export function paidAmountForOrder(order: {
  totals?: { total?: number };
  paymentMethod?: string;
  paidAmount?: number;
}): number {
  const reported = Number(order?.paidAmount);
  if (Number.isFinite(reported) && reported > 0) return reported;
  const total = Number(order?.totals?.total || 0);
  return order?.paymentMethod === "HBX" && USDC_TO_HBX_RATE > 0
    ? total * USDC_TO_HBX_RATE
    : total;
}
