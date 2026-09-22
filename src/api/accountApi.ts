import type { Account, MessageResponse } from "./authApi";
import { config } from "../config";
type TeamMember = {
  id: string;
  userId: string;
  username: string;
  email: string;
  createdAt: string;
};
type TeamPayload =
  | TeamMember[]
  | { data?: TeamMember[]; members?: TeamMember[]; teamMembers?: TeamMember[] };
import type { Identifier } from "./requestTypes";
import axios from "axios";
import { attachSessionExpiry } from "../lib/sessionExpiry";
import { attachApiErrorNormalizer } from "../lib/apiError";

// withCredentials: true — the httpOnly token cookie authenticates these
// calls, not a header this code has to attach.
const client = axios.create({
  baseURL: config.apiUrl,
  withCredentials: true,
  timeout: 15000,
});
attachSessionExpiry(client);
attachApiErrorNormalizer(client);

export async function fetchAccount() {
  const { data } = await client.get<Account>("/account/me");
  return data; // { id, username, email, createdAt }
}

// Username only. An account's email changes only on request, made by an
// admin — see Profile.jsx's "Request a change".
export async function updateAccount({ username }: { username: string }) {
  const { data } = await client.put<Account>("/account/me", { username });
  return data; // { id, username, email }
}

export async function changePassword({
  currentPassword,
  password,
}: {
  currentPassword: string;
  password: string;
}) {
  const { data } = await client.post<MessageResponse>(
    "/account/change-password",
    {
      currentPassword,
      password,
    },
  );
  return data; // { message }
}

// DELETE /account/me — irreversible. Re-authenticates with the password
// rather than relying on the session cookie alone (see the backend's
// deleteAccountSchema), so an unattended unlocked device can't destroy
// the account. The server clears the auth cookie in its response, so
// there's no separate logout call to make afterwards.
export async function deleteAccount({ password }: { password: string }) {
  const { data } = await client.delete<MessageResponse>("/account/me", {
    data: { password },
  });
  return data; // { message }
}

function normalizeMemberList(data: TeamPayload) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.members)) return data.members;
  if (Array.isArray(data?.teamMembers)) return data.teamMembers;
  return [];
}

export async function fetchTeamMembers() {
  const members: TeamMember[] = [];
  // Sharing needs the complete team, while the profile uses explicit pages.
  for (let page = 1; ; page += 1) {
    const result = await fetchTeamMembersPage({ page, pageSize: 100 });
    members.push(...result.members);
    if (
      result.members.length === 0 ||
      page * result.pageSize >= result.totalCount
    ) {
      return members;
    }
  }
}

export async function fetchTeamMembersPage({
  page = 1,
  pageSize = 20,
  productId,
}: { page?: number; pageSize?: number; productId?: Identifier } = {}) {
  const { data } = await client.get<{
    data: TeamMember[];
    page?: number;
    pageSize?: number;
    totalCount?: number;
  }>("/account/team", {
    params: { page, pageSize, productId: productId || undefined },
  });
  return {
    members: normalizeMemberList(data),
    page: data.page || page,
    pageSize: data.pageSize || pageSize,
    totalCount: data.totalCount || 0,
  };
}

export async function addTeamMember(username: string) {
  const { data } = await client.post<{ data: TeamMember } | TeamMember>(
    "/account/team",
    { username },
  );
  return "data" in data ? data.data : data;
}

export async function removeTeamMember(teamMemberId: Identifier) {
  const { data } = await client.delete<MessageResponse>(
    `/account/team/${teamMemberId}`,
  );
  return data;
}

export async function claimRewards(walletAddress: string) {
  const { data } = await client.post<{
    claimId: string;
    points: number;
    hbxAmount: number;
    signature: string;
    rewardPoints: number;
  }>("/account/rewards/claim", { walletAddress }, { timeout: 30000 });
  return data;
}
