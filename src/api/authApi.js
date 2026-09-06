import axios from "axios";

// withCredentials: true so the httpOnly `token` cookie login/register set
// gets sent back on every later request (account/webthree calls) — see
// makeRequest.js's comment for why there's no client-held JWT anymore.
const authClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
});

// POST /api/auth/register — creates the account (hashed password, stored
// in wrhseapi's own User table) but does NOT set the auth cookie — the
// address still has to be confirmed. Returns { message }; the caller
// should show a "check your email" state, not treat this as logged in.
export async function signup({ username, email, password }) {
  const { data } = await authClient.post("/auth/register", { username, email, password });
  return data;
}

// POST /api/auth/login — identifier can be username OR email. A correct
// password no longer sets the auth cookie itself: it only triggers a
// magic-link email. Returns { message }; the caller should show a
// "check your email for a login link" state. The cookie is set later by
// verifyLoginToken, once that link is clicked.
export async function login({ identifier, password }) {
  const { data } = await authClient.post("/auth/login", { identifier, password });
  return data;
}

// POST /api/auth/confirm-email — `token` is from the confirmation
// email's ?token= query param. Returns { message }. Does not log the
// user in — route them to /login afterward.
export async function confirmEmail({ token }) {
  const { data } = await authClient.post("/auth/confirm-email", { token });
  return data;
}

// POST /api/auth/verify-login — `token` is from the magic-link email's
// ?token= query param. This is the call that actually sets the auth
// cookie. Returns { id, username, email, createdAt }.
export async function verifyLoginToken({ token }) {
  const { data } = await authClient.post("/auth/verify-login", { token });
  return data;
}

export async function logout() {
  const { data } = await authClient.post("/auth/logout");
  return data;
}

// POST /api/auth/forgot-password — always resolves { message } regardless
// of whether the email belongs to an account (anti-enumeration) — the
// caller should show the same message either way rather than branching
// on the response.
export async function forgotPassword({ email }) {
  const { data } = await authClient.post("/auth/forgot-password", { email });
  return data;
}

// POST /api/auth/reset-password — `token` is from the emailed link's
// ?token= query param (see wrhseapi/lib/clientUrl.js + auth.controller.js
// for how that link gets built). Does NOT log the user in automatically
// (unlike Strapi's built-in flow) — the caller should route to /login.
export async function resetPassword({ token, password }) {
  const { data } = await authClient.post("/auth/reset-password", { token, password });
  return data;
}
