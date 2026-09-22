// Keeps existing UI error handling compatible with the API's standard
// { error: { code, message, details } } response envelope. The normalized
// fields are aliases only; the original error object remains available.
/** @param {import("axios").AxiosError} error */
export function normalizeApiError(error) {
  const payload = error?.response?.data;
  const apiError = payload?.error;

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

/** @param {import("axios").AxiosInstance} client */
export function attachApiErrorNormalizer(client) {
  client.interceptors.response.use(undefined, normalizeApiError);
  return client;
}
