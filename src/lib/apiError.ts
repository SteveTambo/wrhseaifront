import type { AxiosError, AxiosInstance } from "axios";

// Keeps existing UI error handling compatible with the API's standard
// { error: { code, message, details } } response envelope. The normalized
// fields are aliases only; the original error object remains available.
export function normalizeApiError(error: AxiosError): Promise<never> {
  const payload = error?.response?.data as
    { error?: unknown } | null | undefined;
  const apiError = payload?.error as
    { details?: unknown; message?: unknown; code?: unknown } | null | undefined;

  if (apiError && typeof apiError === "object" && error.response) {
    error.response.data = {
      ...payload,
      ...(apiError.details && typeof apiError.details === "object"
        ? apiError.details
        : {}),
      message: apiError.message,
      code: apiError.code,
    };
  }

  return Promise.reject(error);
}

export function attachApiErrorNormalizer(client: AxiosInstance) {
  client.interceptors.response.use(undefined, normalizeApiError);
  return client;
}
