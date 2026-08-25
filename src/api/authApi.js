import axios from "axios";

// Separate from makeRequest.js on purpose: makeRequest carries a static
// `Authorization: bearer VITE_API_TOKEN` header (apiwrhse's storefront
// content-read token, shared by every visitor). These auth endpoints are
// per-user and must NOT send that token — Strapi's users-permissions
// plugin handles auth/register itself and returns its own per-user JWT.
const authClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
});

// POST /api/auth/local/register — creates a real account (hashed
// password, stored in apiwrhse's own users-permissions user table).
// Returns { jwt, user }.
export async function signup({ username, email, password }) {
  const { data } = await authClient.post("/auth/local/register", {
    username,
    email,
    password,
  });
  return data; // { jwt, user }
}

// POST /api/auth/local — identifier can be username OR email. Returns
// { jwt, user }.
export async function login({ identifier, password }) {
  const { data } = await authClient.post("/auth/local", {
    identifier,
    password,
  });
  return data; // { jwt, user }
}

// GET /api/users/me — used to validate/refresh the stored user on app
// load, in case the JWT is still valid but the persisted `user` object
// is stale.
export async function fetchMe(jwt) {
  const { data } = await authClient.get("/users/me", {
    headers: { Authorization: `Bearer ${jwt}` },
  });
  return data;
}

// POST /api/auth/forgot-password — Strapi's built-in flow. Always resolves
// { ok: true } regardless of whether the email belongs to an account
// (anti-enumeration, baked into the plugin itself) — the caller should show
// the same message either way rather than branching on the response.
export async function forgotPassword({ email }) {
  const { data } = await authClient.post("/auth/forgot-password", { email });
  return data; // { ok: true }
}

// POST /api/auth/reset-password — `code` is the token from the emailed
// link's ?code= query param (see api/src/index.js's ensurePasswordResetUrl
// for how that link gets built). Returns a fresh { jwt, user }, same as
// login — a successful reset logs the user straight in.
export async function resetPassword({ code, password, passwordConfirmation }) {
  const { data } = await authClient.post("/auth/reset-password", {
    code,
    password,
    passwordConfirmation,
  });
  return data; // { jwt, user }
}
