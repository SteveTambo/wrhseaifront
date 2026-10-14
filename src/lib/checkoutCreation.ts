/** Only WRHSE errors raised before a reservation/payment exists are discardable. */
export function isUnstartedCheckoutRejection(error: unknown): boolean {
  const response = (
    error as {
      response?: {
        status?: number;
        data?: {
          error?: { code?: string; details?: { inventoryReleased?: boolean } };
        };
      };
    }
  )?.response;
  const code = response?.data?.error?.code;
  return response?.status === 409 && code === "CINEMA_ATTEMPT_CONFLICT"
    ? response.data?.error?.details?.inventoryReleased === true
    : (response?.status === 400 ||
        response?.status === 409 ||
        response?.status === 503) &&
        new Set([
          "CINEMA_SEAT_TAKEN",
          "CINEMA_SEATS_REQUIRED",
          "CINEMA_SEATS_INVALID",
          "CINEMA_CAPACITY_UNAVAILABLE",
          "CINEMA_SALES_CLOSED",
          "CINEMA_SALES_DISABLED",
          "CINEMA_SEPARATE_CHECKOUT",
          "CHECKOUT_PRODUCT_UNAVAILABLE",
        ]).has(code || "");
}
