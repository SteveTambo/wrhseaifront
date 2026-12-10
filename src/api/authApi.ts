export type AccountMode = "CONSUMER" | "BUSINESS";

export interface Account {
  id: string;
  username: string;
  email: string;
  createdAt: string;
  rewardPoints?: number;
  isAdmin?: boolean;
  accountMode?: AccountMode | null;
}
export interface MessageResponse {
  message: string;
}
import { http as authClient } from "./httpClient";

// Shared wrhseapi client (httpClient.ts). withCredentials sends the
// httpOnly auth cookie.

// POST /api/auth/register. Doesn't log in: the email must be confirmed
// first. Returns { message }.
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

export async function resendSignupConfirmation(email: string) {
  const { data } = await authClient.post<MessageResponse>(
    "/auth/register/resend",
    { email },
  );
  return data;
}

// POST /api/auth/login with a username or email. A correct password sends
// a login code; verifyLoginOtp sets the cookie. Returns { message }.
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

// POST /api/auth/confirm-email with the 6-digit code. Doesn't log in;
// send the user to /login.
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

// POST /api/auth/verify-login with the emailed code. Sets the auth cookie
// and returns { id, username, email, createdAt }.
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

// PUT /api/auth/account-mode. Persists the user's storefront experience
// choice after email verification and login.
export async function updateAccountMode(accountMode: AccountMode) {
  const { data } = await authClient.put<{ user: Account }>(
    "/auth/account-mode",
    { accountMode },
  );
  return data.user;
}

export async function logout() {
  const { data } = await authClient.post<MessageResponse>("/auth/logout");
  return data;
}

// POST /api/auth/forgot-password. Always returns the same { message } to
// avoid revealing which emails have accounts.
export async function forgotPassword({ email }: { email: string }) {
  const { data } = await authClient.post<MessageResponse>(
    "/auth/forgot-password",
    { email },
  );
  return data;
}

// POST /api/auth/reset-password with the ?token= from the emailed link.
// Doesn't log in; send the user to /login.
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
