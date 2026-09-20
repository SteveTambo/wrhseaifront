import { config } from "../config";

// ─── CONFIG ───────────────────────────────────────────────────────────────────
// VAT_RATE and TRANSACTION_FEE_RATE are the only two rates that are genuinely
// GLOBAL on ivanaservertenant (GOVERNMENT_WALLET_ADDRESS/
// PLATFORM_TRANSACTION_FEE_RATE env vars there, not tenant-configurable), so
// mirroring them here for the pre-checkout summary is safe. Everything else
// this module used to hardcode — treasury/gov wallet addresses, mint
// addresses, HBX conversion rates, the supplier payout rate — is
// per-tenant on ivanaservertenant (each merchant sets their own in the
// dashboard's "Wallets & mints" tab) and is resolved SERVER-SIDE by
// build-payment-transaction, using the tenant the payment intent belongs to.
// Hardcoding any of that here would silently send every merchant's payment
// to whichever one address happened to be in this app's .env — see the git
// history for why the frontend no longer builds the Solana transaction
// itself.
export const VAT_RATE = 0.16; // 16% VAT, remitted to the (global) government wallet
export const TRANSACTION_FEE_RATE = 0.016; // 1.6% of the pre-VAT subtotal
export const USDC_TO_HBX_RATE = Number(config.usdcToHbxRate);
// Client-side ESTIMATE only, for display before checkout — the actual split
// used on-chain is computed by build-payment-transaction from the tenant's
// own configured rate, and may differ from this if a merchant has set a
// non-default rate.
export const SUPPLIER_PAYOUT_RATE = 0.7;
// ─────────────────────────────────────────────────────────────────────────────

/** @param {number|string} value */
function toMinorUnits(value) {
  const amount = Number(value);
  return Number.isFinite(amount) ? Math.round(amount * 100) : 0;
}

/** @param {number} value */
function fromMinorUnits(value) {
  return value / 100;
}

/**
 * @typedef {Object} CartProduct
 * @property {number|string} id
 * @property {string} title
 * @property {number} price - unit price in USDC
 * @property {number} quantity
 * @property {boolean} [isConsignment]
 * @property {string} [supplierWallet]
 */

/**
 * Net subtotal — amount owed to the company (treasury), pre-VAT.
 * @param {CartProduct[]} products
 * @returns {number}
 */
export function netAmount(products) {
  let totalMinorUnits = 0;
  products.forEach((item) => {
    totalMinorUnits += toMinorUnits(item.price) * item.quantity;
  });
  return fromMinorUnits(totalMinorUnits);
}

/** VAT — 16% of the net subtotal, remitted to the government wallet.
 * @param {CartProduct[]} products
 * @returns {number}
 */
export function vatAmount(products) {
  return fromMinorUnits(
    Math.round(toMinorUnits(netAmount(products)) * VAT_RATE),
  );
}

/**
 * Transaction fee — 1.6% of the net subtotal, part of what the customer
 * pays. Settles to the treasury wallet alongside the company commission.
 * @param {CartProduct[]} products
 * @returns {number}
 */
export function transactionFee(products) {
  return fromMinorUnits(
    Math.round(toMinorUnits(netAmount(products)) * TRANSACTION_FEE_RATE),
  );
}

/** Total the customer's wallet actually pays out (net + VAT + fee), in USDC.
 * @param {CartProduct[]} products
 * @returns {number}
 */
export function totalAmount(products) {
  return netAmount(products) + vatAmount(products) + transactionFee(products);
}

/**
 * @param {CartProduct[]} products
 * @returns {number|null} HBX amount, or null if no HBX rate is configured
 */
export function hbxAmount(products) {
  return USDC_TO_HBX_RATE > 0 ? totalAmount(products) * USDC_TO_HBX_RATE : null;
}

// ─── Consignment / supplier settlement helpers ────────────────────────────
// Expects each product in the cart to carry `isConsignment` (bool) and
// `supplierWallet` (string) fields — populate these from the product API
// response when the item is added to the cart.

/** @param {CartProduct[]} products
 * @returns {CartProduct[]} */
export function consignmentItems(products) {
  return products.filter((p) => p.isConsignment && p.supplierWallet);
}

/** @param {CartProduct[]} products
 * @returns {boolean} */
export function isConsignmentOrder(products) {
  return consignmentItems(products).length > 0;
}

/**
 * Groups consignment items by supplier wallet, summing each supplier's own
 * net amount (qty × price, in USDC). Display-only estimate — see
 * SUPPLIER_PAYOUT_RATE above.
 * @param {CartProduct[]} products
 * @returns {Map<string, number>} supplierWallet -> netAmount
 */
export function supplierBreakdown(products) {
  const map = new Map();
  consignmentItems(products).forEach((p) => {
    const itemNet = fromMinorUnits(toMinorUnits(p.price) * p.quantity);
    map.set(p.supplierWallet, (map.get(p.supplierWallet) || 0) + itemNet);
  });
  return map;
}

/**
 * Estimated total settlement across all suppliers in the cart, in USDC —
 * display only; build-payment-transaction computes the authoritative split
 * server-side from the tenant's own configured rate.
 * @param {CartProduct[]} products
 * @returns {number}
 */
export function totalSupplierAmount(products) {
  let total = 0;
  supplierBreakdown(products).forEach((net) => {
    total += fromMinorUnits(
      Math.round(toMinorUnits(net) * SUPPLIER_PAYOUT_RATE),
    );
  });
  return total;
}

/**
 * @param {{ totals?: { total?: number }, paymentMethod?: string }} order
 * @returns {number}
 */
export function paidAmountForOrder(order) {
  const total = Number(order?.totals?.total || 0);
  return order?.paymentMethod === "HBX" && USDC_TO_HBX_RATE > 0
    ? total * USDC_TO_HBX_RATE
    : total;
}
