import { makePaymentsRequest } from "../makePaymentsRequest";
import { toVerifyPaymentResult } from "./paymentTypes";

const CLIENT_RETRY_DELAYS_MS = [400, 800];

/** @param {number} ms */
const delay = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

function errorCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const response = (error as { response?: { data?: unknown } }).response;
  const data = response?.data;
  if (typeof data !== "object" || data === null) return undefined;
  const paymentError = (
    data as {
      error?: { code?: unknown; details?: { code?: unknown } };
    }
  ).error;
  const code = paymentError?.code ?? paymentError?.details?.code;
  return typeof code === "string" ? code : undefined;
}

/**
 * Retry only the known RPC-indexing lag response; other POST failures stay final.
 * @param {{intentId: string, signature: string, walletAddress: string, paymentMethod: string}} payload
 * @returns {Promise<{ data: import("./paymentTypes").VerifyPaymentResult }>}
 */
export async function verifyPaymentWithRetry(payload: {
  intentId: string;
  signature: string;
  walletAddress: string;
  paymentMethod: string;
}): Promise<{ data: import("./paymentTypes").VerifyPaymentResult }> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      const response = await makePaymentsRequest.post(
        "/webthree/verify-payment",
        payload,
      );
      return { data: toVerifyPaymentResult(response.data) };
    } catch (error) {
      const delayMs = CLIENT_RETRY_DELAYS_MS[attempt];
      if (
        errorCode(error) !== "TRANSACTION_NOT_FOUND" ||
        delayMs === undefined
      ) {
        throw error;
      }
      await delay(delayMs);
    }
  }
}
