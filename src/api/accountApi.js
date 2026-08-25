import axios from "axios";

// Same reasoning as authApi.js's authClient: per-user calls must not carry
// the shared VITE_API_TOKEN storefront-read token, only the caller's own
// JWT.
const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
});

export async function fetchAccount(jwt) {
  const { data } = await client.get("/account/me", {
    headers: { Authorization: `Bearer ${jwt}` },
  });
  return data; // { id, username, email, createdAt }
}

export async function updateAccount({ jwt, username, email }) {
  const { data } = await client.put(
    "/account/me",
    { username, email },
    { headers: { Authorization: `Bearer ${jwt}` } },
  );
  return data; // { id, username, email }
}

// Strapi's built-in users-permissions endpoint — no custom backend route
// needed for this one. Returns a fresh { jwt, user } since the plugin
// reissues the token after a password change.
export async function changePassword({
  jwt,
  currentPassword,
  password,
  passwordConfirmation,
}) {
  const { data } = await client.post(
    "/auth/change-password",
    { currentPassword, password, passwordConfirmation },
    { headers: { Authorization: `Bearer ${jwt}` } },
  );
  return data; // { jwt, user }
}
