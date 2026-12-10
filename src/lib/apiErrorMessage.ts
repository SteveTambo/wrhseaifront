// What a rejected API call looks like after lib/apiError.js has normalized it:
// an axios-style error whose response body carries { message, code, ...details }.
// `catch (err)` is `unknown`, so UI code reads it through these helpers rather
// than casting at every call site.
export interface ApiErrorLike {
  name?: string;
  message?: string;
  code?: string;
  response?: {
    status?: number;
    data?: {
      message?: string;
      code?: string;
      /** Some endpoints nest the message under the standard error envelope. */
      error?: { message?: string; code?: string };
      [detail: string]: unknown;
    };
  };
}

export function asApiError(err: unknown): ApiErrorLike {
  return (err && typeof err === "object" ? err : {}) as ApiErrorLike;
}

/** The server's message for a failed call, or `fallback` when it sent none. */
export function apiErrorMessage(err: unknown, fallback: string): string {
  const data = asApiError(err).response?.data;
  // Some API responses (and older interceptors) put the whole error envelope
  // in `message`. Never pass that object to React as a renderable child.
  const rawMessage: unknown = data?.message;
  const message =
    typeof rawMessage === "string"
      ? rawMessage
      : typeof data?.error?.message === "string"
        ? data.error.message
        : null;
  return message?.trim() ? message : fallback;
}

/** The API error code, including the standard nested error envelope. */
export function apiErrorCode(err: unknown): string | null {
  const data = asApiError(err).response?.data;
  if (typeof data?.code === "string") return data.code;
  return typeof data?.error?.code === "string" ? data.error.code : null;
}
