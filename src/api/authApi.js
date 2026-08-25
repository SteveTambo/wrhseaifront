import axios from "axios";

// withCredentials: true so the httpOnly `token` cookie login/register set
// gets sent back on every later request (account/webthree calls) — see
// makeRequest.js's comment for why there's no client-held JWT anymore.
const authClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
});

// POST /api/auth/register — creates a real account (hashed password,
// stored in wrhseapi's own User table) and sets the auth cookie. Returns
// { id, username, email, createdAt }.
export async function signup({ username, email, password }) {
  const { data } = await authClient.post("/auth/register", { username, email, password });
  return data;
}

// POST /api/auth/login — identifier can be username OR email. Sets the
// auth cookie. Returns { id, username, email, createdAt }.
export async function login({ identifier, password }) {
  const { data } = await authClient.post("/auth/login", { identifier, password });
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
