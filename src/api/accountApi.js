import axios from "axios";
import { attachSessionExpiry } from "../lib/sessionExpiry";
import { attachApiErrorNormalizer } from "../lib/apiError";

// withCredentials: true — the httpOnly token cookie authenticates these
// calls, not a header this code has to attach.
const client = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
  timeout: 15000,
});
attachSessionExpiry(client);
attachApiErrorNormalizer(client);

export async function fetchAccount() {
  const { data } = await client.get("/account/me");
  return data; // { id, username, email, createdAt }
}

// Username only. An account's email changes only on request, made by an
// admin — see Profile.jsx's "Request a change".
export async function updateAccount({ username }) {
  const { data } = await client.put("/account/me", { username });
  return data; // { id, username, email }
}

export async function changePassword({ currentPassword, password }) {
  const { data } = await client.post("/account/change-password", {
    currentPassword,
    password,
  });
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

function normalizeMemberList(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.members)) return data.members;
  if (Array.isArray(data?.teamMembers)) return data.teamMembers;
  return [];
}

export async function fetchTeamMembers() {
  const { data } = await client.get("/account/team");
  return normalizeMemberList(data);
}

export async function fetchTeamMembersPage({
  page = 1,
  pageSize = 20,
  productId,
} = {}) {
  const { data } = await client.get("/account/team", {
    params: { page, pageSize, productId: productId || undefined },
  });
  return {
    members: normalizeMemberList(data),
    page: data.page || page,
    pageSize: data.pageSize || pageSize,
    totalCount: data.totalCount || 0,
  };
}

export async function addTeamMember(username) {
  const { data } = await client.post("/account/team", { username });
  return data.data ?? data;
}

export async function removeTeamMember(teamMemberId) {
  const { data } = await client.delete(`/account/team/${teamMemberId}`);
  return data;
}
