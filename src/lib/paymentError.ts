import type { AxiosError } from "axios";
import i18n from "../i18n";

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

function responseCode(data: PaymentErrorBody | undefined): string | undefined {
  const responseError = data?.error;
  if (typeof responseError === "object" && responseError !== null) {
    if (typeof responseError.code === "string") return responseError.code;
    const details = responseError.details;
    if (
      typeof details === "object" &&
      details !== null &&
      typeof details.code === "string"
    ) {
      return details.code;
    }
  }
  return typeof data?.code === "string" ? data.code : undefined;
}

function collectErrorText(error: AxiosError<unknown>): string {
  const data = responseBody(error);
  const responseError = data?.error;
  const details =
    typeof responseError === "object" && responseError !== null
      ? responseError.details
      : undefined;
  const errorObject =
    typeof responseError === "object" && responseError !== null
      ? responseError
      : undefined;
  const detailsObject =
    typeof details === "object" && details !== null ? details : undefined;
  const values = [
    data?.message,
    responseError,
    errorObject?.code,
    errorObject?.message,
    details,
    detailsObject?.message,
    detailsObject?.code,
    data?.code,
  ];

  return values
    .filter((value): value is string => typeof value === "string")
    .join(" ");
}

export function getPaymentErrorMessage(error: AxiosError<unknown>): string {
  const data = responseBody(error);
  const responseError = data?.error;
  const errorCode = responseCode(data);
  const errorText = collectErrorText(error);
  const responseMessage =
    typeof data?.message === "string"
      ? data.message
      : typeof responseError === "string"
        ? responseError
        : typeof responseError === "object" &&
            responseError !== null &&
            typeof responseError.message === "string"
          ? responseError.message
          : undefined;

  if (errorCode === "INVALID_TENANT_API_KEY") {
    return INVALID_TENANT_API_KEY_MESSAGE;
  }

  if (errorCode === "INSUFFICIENT_SOL") {
    return (
      responseMessage || i18n.t("ui.walletPaymentErrors.solNeededForNetworkFee")
    );
  }

  if (errorCode === "HBX_TOKEN_ACCOUNT_REQUIRED") {
    return HBX_ATA_MESSAGE;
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

  return responseMessage || "Could not verify eligibility. Please try again.";
}
