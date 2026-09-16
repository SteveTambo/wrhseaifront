const INVALID_TENANT_API_KEY_MESSAGE =
  "The merchant payment key is invalid or has been rotated. Please ask the store owner to update it in the merchant account settings.";

export function getPaymentErrorMessage(error) {
  const responseError = error?.response?.data?.error;
  const errorCode = typeof responseError === "object" ? responseError.code : undefined;

  if (errorCode === "INVALID_TENANT_API_KEY") {
    return INVALID_TENANT_API_KEY_MESSAGE;
  }

  if (typeof responseError === "string" && /invalid tenant api key/i.test(responseError)) {
    return INVALID_TENANT_API_KEY_MESSAGE;
  }

  return (
    error?.response?.data?.message ||
    (typeof responseError === "object" ? responseError.message : responseError) ||
    "Could not verify eligibility. Please try again."
  );
}