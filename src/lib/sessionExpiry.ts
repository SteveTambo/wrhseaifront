// Signs the browser out when the API says the session has ended.
//
// The session is an httpOnly cookie (7-day JWT, also ended by a password
// change elsewhere), but the signed-in display is redux-persist's auth.user,
// which never expires. Without this the app kept showing a signed-in user
// whose account calls all failed.
//
// wrhseapi marks these responses with code SESSION_ENDED (no cookie, bad or
// expired token, password change, deleted account). attachSessionExpiry()
// adds an interceptor that passes them to the handler registered in
// main.jsx. Other 401/403s are left to the caller.
//
// A request can opt out with `keepSessionOnExpiry: true` in its axios
// config. That is for optional calls that only add to a page, like the store
// page's "is this your store?" check: a signed-in flag without a cookie (an
// in-app browser that doesn't send it) should mean no owner controls, not
// being signed out of a page anyone can browse. Anything that needs the
// session still ends it on its own failure.

export const SESSION_ENDED = "SESSION_ENDED";

type SessionEndedError = AxiosError<{ code?: string }> & {
  config?: InternalAxiosRequestConfig & { keepSessionOnExpiry?: boolean };
};

let handler: (() => void) | null = null;

// Registered once, from main.jsx, which is the only place that holds the
// persisted store. Server rendering never registers one.
/** @param {() => void} fn */
export function onSessionEnded(fn: () => void): void {
  handler = fn;
}

/** @param {{ response?: { data?: { code?: string } } }} error */
export function isSessionEnded(error: unknown): error is SessionEndedError {
  if (typeof error !== "object" || error === null) return false;
  const candidate = error as SessionEndedError;
  return candidate.response?.data?.code === SESSION_ENDED;
}

export function attachSessionExpiry(client: AxiosInstance): AxiosInstance {
  const handleError = (error: SessionEndedError): Promise<never> => {
    if (
      isSessionEnded(error) &&
      !error.config?.keepSessionOnExpiry &&
      handler
    ) {
      handler();
    }
    // The caller still gets the rejection, so its own loading state ends.
    return Promise.reject(error);
  };
  client.interceptors.response.use(undefined, handleError);
  return client;
}
import type {
  AxiosError,
  AxiosInstance,
  InternalAxiosRequestConfig,
} from "axios";
