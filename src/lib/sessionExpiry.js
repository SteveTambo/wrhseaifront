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

export const SESSION_ENDED = "SESSION_ENDED";

/** @type {(() => void)|null} */
let handler = null;

// Registered once, from main.jsx, which is the only place that holds the
// persisted store. Server rendering never registers one.
/** @param {() => void} fn */
export function onSessionEnded(fn) {
  handler = fn;
}

/** @param {{ response?: { data?: { code?: string } } }} error */
export function isSessionEnded(error) {
  return error?.response?.data?.code === SESSION_ENDED;
}

/** @param {{ interceptors: { response: { use: Function } } }} client */
export function attachSessionExpiry(client) {
  /** @type {(error: { response?: { data?: { code?: string } } }) => Promise<never>} */
  const handleError = (error) => {
    if (isSessionEnded(error) && handler) handler();
    // The caller still gets the rejection, so its own loading state ends.
    return Promise.reject(error);
  };
  client.interceptors.response.use(undefined, handleError);
  return client;
}
