export interface Account {
  id: string;
  username: string;
  email: string;
  createdAt: string;
  isAdmin?: boolean;
}
export interface MessageResponse {
  message: string;
}
import { config } from "../config";
import axios from "axios";
import { attachSessionExpiry } from "../lib/sessionExpiry";
import { attachApiErrorNormalizer } from "../lib/apiError";

// withCredentials: true so the httpOnly `token` cookie login/register set
// gets sent back on every later request (account/webthree calls) — see
// makeRequest.js's comment for why there's no client-held JWT anymore.
const authClient = axios.create({
  baseURL: config.apiUrl,
  withCredentials: true,
  timeout: 15000,
});
attachSessionExpiry(authClient); // see lib/sessionExpiry.js
attachApiErrorNormalizer(authClient);

// POST /api/auth/register — creates the account (hashed password, stored
// in wrhseapi's own User table) but does NOT set the auth cookie — the
// address still has to be confirmed. Returns { message }; the caller
// should show a "check your email" state, not treat this as logged in.
export async function signup({
  username,
  email,
  password,
}: {
  username: string;
  email: string;
  password: string;
}) {
  const { data } = await authClient.post<MessageResponse>("/auth/register", {
    username,
    email,
    password,
  });
  return data;
}

export async function checkSignupAvailability({
  username,
  email,
}: {
  username?: string;
  email?: string;
}) {
  const { data } = await authClient.post<{
    usernameAvailable: boolean | null;
    emailAvailable: boolean | null;
  }>("/auth/register/availability", {
    username,
    email,
  });
  return data;
}

// POST /api/auth/login — identifier can be username OR email. A correct
// password no longer sets the auth cookie itself: it only triggers a
// login-code email. Returns { message }; the caller should show an
// inline "enter the code we emailed you" field, not navigate away — the
// cookie is set later by verifyLoginOtp, once that code is submitted.
export async function login({
  identifier,
  password,
}: {
  identifier: string;
  password: string;
}) {
  const { data } = await authClient.post<MessageResponse>("/auth/login", {
    identifier,
    password,
  });
  return data;
}

// POST /api/auth/confirm-email — `code` is the 6-digit code from the
// confirmation email. Returns { message }. Does not log the user in —
// route them to /login afterward.
export async function confirmEmail({
  email,
  code,
}: {
  email: string;
  code: string;
}) {
  const { data } = await authClient.post<MessageResponse>(
    "/auth/confirm-email",
    {
      email,
      code,
    },
  );
  return data;
}

// POST /api/auth/verify-login — `code` is the 6-digit code from the
// login email. This is the call that actually sets the auth cookie.
// Returns { id, username, email, createdAt }.
export async function verifyLoginOtp({
  identifier,
  code,
}: {
  identifier: string;
  code: string;
}) {
  const { data } = await authClient.post<Account>("/auth/verify-login", {
    identifier,
    code,
  });
  return data;
}

export async function logout() {
  const { data } = await authClient.post<MessageResponse>("/auth/logout");
  return data;
}

// POST /api/auth/forgot-password — always resolves { message } regardless
// of whether the email belongs to an account (anti-enumeration) — the
// caller should show the same message either way rather than branching
// on the response.
export async function forgotPassword({ email }: { email: string }) {
  const { data } = await authClient.post<MessageResponse>(
    "/auth/forgot-password",
    { email },
  );
  return data;
}

// POST /api/auth/reset-password — `token` is from the emailed link's
// ?token= query param (see wrhseapi/lib/clientUrl.js + auth.controller.js
// for how that link gets built). Does NOT log the user in automatically
// (unlike Strapi's built-in flow) — the caller should route to /login.
export async function resetPassword({
  token,
  password,
}: {
  token: string;
  password: string;
}) {
  const { data } = await authClient.post<MessageResponse>(
    "/auth/reset-password",
    {
      token,
      password,
    },
  );
  return data;
}
