import { makePaymentsRequest } from "../makePaymentsRequest";
import { toVerifyPaymentResult } from "./paymentTypes";

const CLIENT_RETRY_DELAYS_MS = [400, 800];
// A confirmed payment becomes final in about 15 seconds; wait up to a minute
// before telling the buyer it is still being checked.
const FINALITY_RETRY_DELAY_MS = 2000;
const FINALITY_RETRY_LIMIT = 30;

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
 * Retry only the known waiting responses (RPC indexing lag, and the network
 * still finalizing a confirmed payment); other POST failures stay final.
 * @param {{intentId: string, signature: string, walletAddress: string, paymentMethod: string}} payload
 * @returns {Promise<{ data: import("./paymentTypes").VerifyPaymentResult }>}
 */
export async function verifyPaymentWithRetry(payload: {
  intentId: string;
  signature: string;
  walletAddress: string;
  paymentMethod: string;
}): Promise<{ data: import("./paymentTypes").VerifyPaymentResult }> {
  let finalityAttempts = 0;
  for (let attempt = 0; ; attempt += 1) {
    try {
      const response = await makePaymentsRequest.post(
        "/webthree/verify-payment",
        payload,
      );
      return { data: toVerifyPaymentResult(response.data) };
    } catch (error) {
      if (
        errorCode(error) === "TRANSACTION_NOT_FINALIZED" &&
        finalityAttempts < FINALITY_RETRY_LIMIT
      ) {
        finalityAttempts += 1;
        await delay(FINALITY_RETRY_DELAY_MS);
        attempt -= 1;
        continue;
      }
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
