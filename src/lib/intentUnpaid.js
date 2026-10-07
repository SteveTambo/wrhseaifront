import { makePaymentsRequest } from "../makePaymentsRequest";
import { asPaymentError } from "./paymentTypes";

/**
 * True only when the payment service answers that the intent was never paid:
 * still open, expired, or hidden with 404 (the provider hides an expired unpaid
 * intent). Any other answer or failure counts as "maybe paid", and the caller
 * keeps the intent.
 * @param {string} intentId
 */
export async function isIntentUnpaid(intentId) {
  try {
    const response = await makePaymentsRequest.get(
      `/webthree/payment-intents/${encodeURIComponent(intentId)}`,
    );
    return (
      response.data?.status === "created" || response.data?.status === "expired"
    );
  } catch (error) {
    return asPaymentError(error).response?.status === 404;
  }
}
