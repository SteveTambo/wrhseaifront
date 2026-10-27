import type { AxiosResponse } from "axios";
import i18n from "../i18n";

// Shared by every payment flow: checkout (usePaymentFlow), donations
// (useDonationPayment) and store publication fees (useIntentPayment).

export type PaymentFlow = "checkout" | "donation" | "intent" | "checkout-scan";

// What a flow saves to sessionStorage once the wallet has signed, so a
// reload or lost response can be checked before paying again
// (lib/pendingPayment.js, lib/recoverPendingPayment.ts).
export type PendingPayment = {
  intentId: string;
  signature: string;
  walletAddress: string;
  paymentMethod: string;
  lastValidBlockHeight?: number;
  // Checkout and donations keep the order-save credential with the attempt.
  checkoutToken?: string | null;
  // Checkout keeps the order details so a confirmed payment can be recorded
  // after a reload if the first order-save request failed.
  checkoutOrder?: unknown;
  // Who the payment belongs to, for flows that need an account's attempt kept
  // from another account in the same tab (store publication fees).
  owner?: string;
  savedAt?: number;
};

// POST /webthree/build-payment-transaction, plus the intent it was built for.
export type BuiltPaymentTransaction = {
  intentId: string;
  orderId?: string;
  transaction: string;
  // What the transaction will move, in the payment currency (HBX or USDC).
  breakdown?: { total?: number };
};

// Thrown by the payment path: an Axios error, a wallet rejection (code
// 4001), or signSendConfirm's own SOLANA_TRANSACTION_FAILED.
export type PaymentError = Error & {
  status?: number;
  code?: string | number;
  cause?: unknown;
  response?: AxiosResponse<{
    message?: string;
    error?: {
      code?: string;
      message?: string;
      // productIds: CHECKOUT_PRODUCT_UNAVAILABLE, the cart lines now gone.
      details?: { code?: string; productIds?: Array<number | string> };
    };
  }>;
  paymentStage?: "sign" | "blockhash";
};

export function asPaymentError(error: unknown): PaymentError {
  if (error instanceof Error) return error as PaymentError;
  const errorLike =
    typeof error === "object" && error !== null
      ? (error as { message?: unknown })
      : null;
  const normalized = new Error(
    typeof errorLike?.message === "string" ? errorLike.message : String(error),
  );
  if (errorLike) Object.assign(normalized, errorLike);
  return normalized as PaymentError;
}

// POST /webthree/verify-payment. Only a literal `true` counts as paid: a
// truthy string or number from a misbehaving response must not release an
// order or clear a pending payment.
export type VerifyPaymentResult = {
  success: boolean;
  message?: string;
  // What the payment service recorded as paid, in the currency paid in.
  totalPaid?: number;
};

export function toVerifyPaymentResult(data: unknown): VerifyPaymentResult {
  const body =
    typeof data === "object" && data !== null
      ? (data as { success?: unknown; message?: unknown; totalPaid?: unknown })
      : {};
  const totalPaid = Number(body.totalPaid);
  return {
    success: body.success === true,
    ...(typeof body.message === "string" && { message: body.message }),
    ...(typeof body.totalPaid === "number" &&
      Number.isFinite(totalPaid) &&
      totalPaid > 0 && { totalPaid }),
  };
}

// The build response must carry a serialized transaction to sign; anything
// else fails here rather than inside the wallet.
export function toBuiltPaymentTransaction(
  intentId: string,
  data: unknown,
): BuiltPaymentTransaction {
  const body =
    typeof data === "object" && data !== null
      ? (data as { transaction?: unknown; orderId?: unknown })
      : {};
  if (typeof body.transaction !== "string" || !body.transaction) {
    throw new Error(i18n.t("ui.paymentTypes.thePaymentServiceReturnedNo"));
  }
  return {
    ...(data as object),
    intentId,
    transaction: body.transaction,
    ...(typeof body.orderId === "string" && { orderId: body.orderId }),
  };
}
