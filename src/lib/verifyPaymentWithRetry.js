import { makePaymentsRequest } from "../makePaymentsRequest";
import { toVerifyPaymentResult } from "./paymentTypes";

const CLIENT_RETRY_DELAYS_MS = [400, 800];

/** @param {number} ms */
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** @param {any} error */
function errorCode(error) {
  return (
    error?.response?.data?.error?.code ||
    error?.response?.data?.error?.details?.code
  );
}

/**
 * Retry only the known RPC-indexing lag response; other POST failures stay final.
 * @param {{intentId: string, signature: string, walletAddress: string, paymentMethod: string}} payload
 * @returns {Promise<{ data: import("./paymentTypes").VerifyPaymentResult }>}
 */
export async function verifyPaymentWithRetry(payload) {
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
