import axios from "axios";

// withCredentials: true — the httpOnly token cookie authenticates these
// calls, not a header this code has to attach.
const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
});

export async function fetchAccount() {
  const { data } = await client.get("/account/me");
  return data; // { id, username, email, createdAt }
}

export async function updateAccount({ username, email }) {
  const { data } = await client.put("/account/me", { username, email });
  return data; // { id, username, email }
}

export async function changePassword({ currentPassword, password }) {
  const { data } = await client.post("/account/change-password", { currentPassword, password });
  return data; // { message }
}
