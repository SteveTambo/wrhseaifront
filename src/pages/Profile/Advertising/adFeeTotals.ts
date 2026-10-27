import { formatUsdc } from "../../../lib/money";
import { singleAmountTotals } from "../../../lib/orderTotals";

// The advertising fee as IVANA charges it: the fee, 16% VAT and the 1.6%
// transaction fee (5 USDC becomes 5.88). Every ad screen prices from here.
export const advertisingFeeTotals = (fee: number) =>
  singleAmountTotals(fee, { vat: true });

/** The amount the merchant's wallet is asked for, formatted. */
export const advertisingAmountToPay = (fee: number) =>
  formatUsdc(advertisingFeeTotals(fee).total);
