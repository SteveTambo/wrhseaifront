import type { Account, MessageResponse } from "./authApi";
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
import type { components } from "./generated/wrhseApiTypes";
import type { components as deliveryComponents } from "./generated/consumerDeliveryTypes";
import { http as client } from "./httpClient";

const MAX_TEAM_PAGES = 1000;

export type TeamWorkspace = components["schemas"]["TeamWorkspace"];
export type ConsumerDeliveryDetails =
  deliveryComponents["schemas"]["ConsumerDeliveryDetailsResponse"];
export type ConsumerDeliveryDetailsInput =
  deliveryComponents["schemas"]["ConsumerDeliveryDetails"];

export async function fetchTeamWorkspaces({
  signal,
}: { signal?: AbortSignal } = {}) {
  const { data } = await client.get<{ data: TeamWorkspace[] }>(
    "/account/team/workspaces",
    { signal },
  );
  return data.data;
}

export async function fetchAccount({ signal }: { signal?: AbortSignal } = {}) {
  const { data } = await client.get<Account>(
    "/account/me",
    signal ? { signal } : undefined,
  );
  return data; // { id, username, email, createdAt }
}

export async function fetchConsumerDeliveryDetails({
  signal,
}: { signal?: AbortSignal } = {}) {
  const { data } = await client.get<{ data: ConsumerDeliveryDetails }>(
    "/account/me/delivery-details",
    signal ? { signal } : undefined,
  );
  return data.data;
}

export async function saveConsumerDeliveryDetails(
  details: ConsumerDeliveryDetailsInput,
) {
  const { data } = await client.put<{ data: ConsumerDeliveryDetails }>(
    "/account/me/delivery-details",
    details,
  );
  return data.data;
}

// Username only; email changes go through an admin request (Profile.jsx).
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

// DELETE /account/me. Requires the password so an unattended device can't
// delete the account. The server clears the auth cookie.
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
    if (page > MAX_TEAM_PAGES) {
      throw new Error("Team member pagination exceeded the safety limit.");
    }
    const result = await fetchTeamMembersPage({ page, pageSize: 100 });
    members.push(...result.members);
    if (result.members.length === 0) {
      return members;
    }
    if (result.hasPaginationMetadata && result.totalCount !== undefined) {
      if (page * result.pageSize >= result.totalCount) return members;
    } else if (result.members.length < result.pageSize) {
      return members;
    }
  }
}

export async function fetchTeamMembersPage({
  page = 1,
  pageSize = 20,
  productId,
}: { page?: number; pageSize?: number; productId?: Identifier } = {}) {
  if (
    !Number.isInteger(page) ||
    page < 1 ||
    !Number.isInteger(pageSize) ||
    pageSize < 1
  ) {
    throw new Error("Invalid team pagination metadata.");
  }
  const { data } = await client.get<
    TeamPayload & {
      page?: number;
      pageSize?: number;
      totalCount?: number;
    }
  >("/account/team", {
    params: { page, pageSize, productId: productId || undefined },
  });
  if (!data || (typeof data !== "object" && !Array.isArray(data))) {
    throw new Error("Invalid team response.");
  }
  const members = normalizeMemberList(data);
  const responsePage = Array.isArray(data) ? undefined : data.page;
  const responsePageSize = Array.isArray(data) ? undefined : data.pageSize;
  const responseTotalCount = Array.isArray(data) ? undefined : data.totalCount;
  if (
    responsePage !== undefined &&
    (!Number.isInteger(responsePage) || responsePage < 1)
  ) {
    throw new Error("Invalid team pagination metadata.");
  }
  if (
    responsePageSize !== undefined &&
    (!Number.isInteger(responsePageSize) || responsePageSize <= 0)
  ) {
    throw new Error("Invalid team pagination metadata.");
  }
  if (
    responseTotalCount !== undefined &&
    (!Number.isInteger(responseTotalCount) || responseTotalCount < 0)
  ) {
    throw new Error("Invalid team pagination metadata.");
  }
  return {
    members,
    page: responsePage || page,
    pageSize: responsePageSize || pageSize,
    totalCount: responseTotalCount,
    hasPaginationMetadata:
      responsePage !== undefined ||
      responsePageSize !== undefined ||
      responseTotalCount !== undefined,
  };
}

export async function requestTeamMemberOtp(username: string) {
  const { data } = await client.post<{ message: string }>("/account/team/otp", {
    username,
  });
  return data;
}

export async function addTeamMember(username: string, code: string) {
  const { data } = await client.post<{ data: TeamMember } | TeamMember>(
    "/account/team",
    { username, code },
  );
  return "data" in data ? data.data : data;
}

export async function removeTeamMember(teamMemberId: Identifier) {
  const { data } = await client.delete<MessageResponse>(
    `/account/team/${teamMemberId}`,
  );
  return data;
}

// web3.js is loaded only when an address is actually checked (see
// lib/solanaConnection.js for why it stays out of the entry bundle).
async function assertWalletAddress(walletAddress: string) {
  const { PublicKey } = await import("@solana/web3.js");
  try {
    new PublicKey(walletAddress);
  } catch {
    throw new Error("Invalid wallet address.");
  }
}

export async function checkRewardClaimRequirements(walletAddress: string) {
  await assertWalletAddress(walletAddress);
  const { data } = await client.post<{
    walletAddress: string;
    mintAddress: string;
    requiredSol: string;
    ataExists: boolean;
    ataMessage?: string;
    ready: true;
  }>("/account/rewards/check", { walletAddress }, { timeout: 30000 });
  return data;
}

export async function claimRewards(
  walletAddress: string,
  idempotencyKey: string = crypto.randomUUID(),
) {
  await assertWalletAddress(walletAddress);
  const { data } = await client.post<{
    claimId: string;
    points: number;
    hbxAmount: number;
    signature: string;
    rewardPoints: number;
  }>(
    "/account/rewards/claim",
    { walletAddress, idempotencyKey },
    { timeout: 30000 },
  );
  return data;
}
