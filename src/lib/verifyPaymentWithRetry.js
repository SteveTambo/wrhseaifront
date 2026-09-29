import { makePaymentsRequest } from "../makePaymentsRequest";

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

/** Retry only the known RPC-indexing lag response; other POST failures stay final. */
/** @param {{intentId: string, signature: string, walletAddress: string, paymentMethod: string}} payload */
export async function verifyPaymentWithRetry(payload) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await makePaymentsRequest.post(
        "/webthree/verify-payment",
        payload,
      );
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
