import type { Connection } from "@solana/web3.js";
import { makePaymentsRequest } from "../makePaymentsRequest";
import { createSolanaConnection } from "./solanaConnection";
import { clearPendingPayment, readPendingPayment } from "./pendingPayment";
import { verifyPaymentWithRetry } from "./verifyPaymentWithRetry";

type PaymentFlow = "checkout" | "donation" | "intent";
type RecoveryState =
  "none" | "pending" | "completed" | "expired" | "failed" | "unavailable";

type PendingPayment = {
  intentId: string;
  signature: string;
  walletAddress: string;
  paymentMethod: string;
  lastValidBlockHeight?: number;
  savedAt?: number;
};

// Older saved attempts lack a block height. A recent blockhash lasts roughly
// 60–90 seconds; allow a wide margin before considering those attempts expired.
const LEGACY_EXPIRY_AGE_MS = 5 * 60_000;

function clearIfCurrent(
  flow: PaymentFlow,
  payment: PendingPayment,
  owner?: string,
) {
  const current = readPendingPayment(flow, owner);
  if (
    current?.intentId === payment.intentId &&
    current?.signature === payment.signature
  ) {
    clearPendingPayment(flow, owner);
    return true;
  }
  return false;
}

function completedIfCurrent(
  flow: PaymentFlow,
  payment: PendingPayment,
  owner?: string,
): boolean {
  const current = readPendingPayment(flow, owner);
  if (
    current?.intentId !== payment.intentId ||
    current?.signature !== payment.signature
  ) {
    return false;
  }
  // Checkout must retain its snapshot until recordOrder succeeds. The caller
  // clears it after saving, and can retry the save after another reload.
  return flow === "checkout" || clearIfCurrent(flow, payment, owner);
}

async function intentStatus(
  intentId: string,
  flow: PaymentFlow,
): Promise<string | undefined> {
  try {
    const response = await makePaymentsRequest.get(
      `/webthree/payment-intents/${encodeURIComponent(intentId)}`,
    );
    if (
      flow === "checkout" &&
      response.data?.settlementMode === "escrow" &&
      response.data?.status === "funded"
    )
      return "completed";
    return response.data?.status;
  } catch (error) {
    // The provider hides an expired unpaid intent with 404. Its chain
    // signature must still be checked before release.
    if (
      (error as { response?: { status?: number } })?.response?.status === 404
    ) {
      return "not-found";
    }
    throw error;
  }
}

/**
 * Resolve a saved signature before offering another payment. A missing RPC
 * result alone is never proof of failure: the intent must still be unpaid,
 * the blockhash must have expired, and transaction history must remain empty.
 */
export async function recoverPendingPayment(
  flow: PaymentFlow,
  connection?: Connection,
  owner?: string,
): Promise<RecoveryState> {
  const payment = readPendingPayment(flow, owner) as PendingPayment | null;
  if (!payment) return "none";
  if (!payment.intentId || !payment.signature) {
    clearPendingPayment(flow, owner);
    return "none";
  }

  try {
    const serviceStatus = await intentStatus(payment.intentId, flow);
    if (serviceStatus === "completed") {
      return completedIfCurrent(flow, payment, owner) ? "completed" : "pending";
    }
    // Expired intents still need verification when their signed transaction
    // landed. The API enforces the registered blockhash window before it can
    // settle one; do not clear or resend based on the expiry status alone.
    if (
      serviceStatus !== "created" &&
      serviceStatus !== "expired" &&
      serviceStatus !== "not-found"
    )
      return "pending";

    const rpc = connection ?? (await createSolanaConnection());
    const response = await rpc.getSignatureStatuses([payment.signature], {
      searchTransactionHistory: true,
    });
    const status = response.value[0];
    if (status?.err) {
      return clearIfCurrent(flow, payment, owner) ? "failed" : "pending";
    }
    if (
      status?.confirmationStatus === "confirmed" ||
      status?.confirmationStatus === "finalized"
    ) {
      if (!payment.walletAddress || !payment.paymentMethod) return "pending";
      const verified = await verifyPaymentWithRetry({
        intentId: payment.intentId,
        signature: payment.signature,
        walletAddress: payment.walletAddress,
        paymentMethod: payment.paymentMethod,
      });
      if (verified.data?.success) {
        return completedIfCurrent(flow, payment, owner)
          ? "completed"
          : "pending";
      }
      return "pending";
    }
    if (status) return "pending";

    const finalizedHeight = await rpc.getBlockHeight("finalized");
    const lastValidHeight = Number(payment.lastValidBlockHeight);
    const hasKnownHeight =
      Number.isSafeInteger(lastValidHeight) && lastValidHeight > 0;
    const legacyAge = Date.now() - Number(payment.savedAt);
    const expired = hasKnownHeight
      ? finalizedHeight > lastValidHeight
      : Number.isFinite(legacyAge) && legacyAge >= LEGACY_EXPIRY_AGE_MS;
    if (!expired) return "pending";

    // Recheck after observing finalized expiry. If either RPC lookup finds a
    // transaction or the payment service completed, do not allow another send.
    const transaction = await rpc.getTransaction(payment.signature, {
      commitment: "confirmed",
      maxSupportedTransactionVersion: 0,
    });
    if (transaction) return "pending";
    const latestStatus = await rpc.getSignatureStatuses([payment.signature], {
      searchTransactionHistory: true,
    });
    if (latestStatus.value[0]) return "pending";
    const latestServiceStatus = await intentStatus(payment.intentId, flow);
    if (latestServiceStatus === "completed") {
      return completedIfCurrent(flow, payment, owner) ? "completed" : "pending";
    }
    if (
      latestServiceStatus !== "created" &&
      latestServiceStatus !== "expired" &&
      latestServiceStatus !== "not-found"
    )
      return "pending";

    return clearIfCurrent(flow, payment, owner) ? "expired" : "pending";
  } catch {
    // Any RPC or service failure leaves the payment protected from a resend.
    return "unavailable";
  }
}
