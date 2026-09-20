// What the app does when the API says the session is over.
//
// Being signed in lives in two places that can disagree. The session itself
// is an httpOnly cookie holding a 7-day JWT, which a password change or reset
// on another device also ends (wrhseapi's lib/session.js). The *display* of
// being signed in is redux-persist's auth.user in localStorage, which never
// expires. So once the cookie was gone the app kept showing a signed-in
// merchant whose every account call failed: Store setup sat on "Couldn't
// check whether you already have a payments key saved" with a Try again that
// could never work, and nothing ever said to sign in again. The Android app
// gets there too if the WebView loses its cookie while localStorage survives.
//
// wrhseapi's verifyToken marks every "you are not signed in" answer with
// code SESSION_ENDED: no cookie, an expired or invalid token, a session
// ended by a password change, a deleted account. attachSessionExpiry()
// installs a response interceptor on each wrhseapi axios client that hands
// those to one handler, registered in main.jsx, which signs the browser out.
// Only that code counts. A 401 or 403 for anything else (a tenant key
// missing, a merchant with no store yet) stays an ordinary error for the
// caller to handle.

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
