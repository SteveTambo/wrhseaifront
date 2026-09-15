import axios from "axios";
import { attachSessionExpiry } from "../lib/sessionExpiry";

// withCredentials: true — the httpOnly token cookie authenticates these
// calls, not a header this code has to attach.
const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
});
attachSessionExpiry(client);

export async function fetchAccount() {
  const { data } = await client.get("/account/me");
  return data; // { id, username, email, createdAt }
}

// Username only. The email address changes through the two-step flow
// below, never here.
export async function updateAccount({ username }) {
  const { data } = await client.put("/account/me", { username });
  return data; // { id, username, email }
}

// Email change, step one: re-checks the password and emails a 6-digit code
// to the NEW address. Nothing changes yet.
export async function requestEmailChange({ newEmail, password }) {
  const { data } = await client.post("/account/email-change", { newEmail, password });
  return data; // { message }
}

// Step two: the address changes only once the code sent to it comes back.
export async function confirmEmailChange({ newEmail, code }) {
  const { data } = await client.post("/account/email-change/confirm", { newEmail, code });
  return data; // { id, username, email }
}

export async function changePassword({ currentPassword, password }) {
  const { data } = await client.post("/account/change-password", { currentPassword, password });
  return data; // { message }
}

// DELETE /account/me — irreversible. Re-authenticates with the password
// rather than relying on the session cookie alone (see the backend's
// deleteAccountSchema), so an unattended unlocked device can't destroy
// the account. The server clears the auth cookie in its response, so
// there's no separate logout call to make afterwards.
export async function deleteAccount({ password }) {
  const { data } = await client.delete("/account/me", { data: { password } });
  return data; // { message }
}
