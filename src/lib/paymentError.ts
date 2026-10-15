import type { AxiosError } from "axios";

const INVALID_TENANT_API_KEY_MESSAGE =
  "The merchant payment key is invalid or has been rotated. Please ask the store owner to update it in the merchant account settings.";

const HBX_NOT_CONFIGURED_MESSAGE =
  "HBX payments are not configured for this store. Please choose USDC or contact the store owner.";
const HBX_ATA_MESSAGE =
  "This wallet does not have an HBX token account yet. Create or fund the HBX token account, then try again.";

interface PaymentErrorBody {
  message?: string;
  error?:
    | string
    | {
        code?: string;
        message?: string;
        details?: string | { message?: string; code?: string };
      };
  code?: string;
}

function responseBody(
  error: AxiosError<unknown>,
): PaymentErrorBody | undefined {
  const data = error.response?.data;
  return typeof data === "object" && data !== null
    ? (data as PaymentErrorBody)
    : undefined;
}

function collectErrorText(error: AxiosError<unknown>): string {
  const data = responseBody(error);
  const responseError = data?.error;
  const details =
    typeof responseError === "object" ? responseError.details : undefined;
  const values = [
    data?.message,
    responseError,
    typeof responseError === "object" ? responseError.code : undefined,
    typeof responseError === "object" ? responseError.message : undefined,
    details,
    typeof details === "object" ? details.message : undefined,
    typeof details === "object" ? details.code : undefined,
    data?.code,
  ];

  return values
    .filter((value): value is string => typeof value === "string")
    .join(" ");
}

export function getPaymentErrorMessage(error: AxiosError<unknown>): string {
  const data = responseBody(error);
  const responseError = data?.error;
  const errorCode =
    typeof responseError === "object" ? responseError.code : undefined;
  const errorText = collectErrorText(error);

  if (errorCode === "INVALID_TENANT_API_KEY") {
    return INVALID_TENANT_API_KEY_MESSAGE;
  }

  if (
    typeof responseError === "string" &&
    /invalid tenant api key/i.test(responseError)
  ) {
    return INVALID_TENANT_API_KEY_MESSAGE;
  }

  if (
    /no[_ -]?hbx|hbx.*(not[_ -]?configured|missing|unavailable)|hbx mint/i.test(
      errorText,
    )
  ) {
    return HBX_NOT_CONFIGURED_MESSAGE;
  }

  if (
    /ata|associated token account|token account/i.test(errorText) &&
    /missing|not found|does not exist|create/i.test(errorText)
  ) {
    return HBX_ATA_MESSAGE;
  }

  return (
    data?.message ||
    (typeof responseError === "object"
      ? responseError.message
      : responseError) ||
    "Could not verify eligibility. Please try again."
  );
}
