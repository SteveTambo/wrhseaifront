import { http } from "./httpClient";
import type { AgentScope, BuyerAgentScope } from "./merchantAgentApi";

export interface BuyerAgentKey {
  id: string;
  name: string;
  kind: "BUYER" | "LEGACY";
  keyPrefix: string;
  scopes: AgentScope[];
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  key?: string;
}

export async function fetchBuyerAgentKeys() {
  const { data } = await http.get<{ data: BuyerAgentKey[] }>(
    "/buyer-agent-keys",
  );
  return data.data;
}

export async function createBuyerAgentKey(input: {
  name: string;
  scopes: BuyerAgentScope[];
  currentPassword: string;
}) {
  const { data } = await http.post<{ data: BuyerAgentKey }>(
    "/buyer-agent-keys",
    input,
  );
  return data.data;
}

export async function rotateBuyerAgentKey(
  id: string,
  input: {
    name: string;
    scopes: BuyerAgentScope[];
    currentPassword: string;
  },
) {
  const { data } = await http.post<{ data: BuyerAgentKey }>(
    `/buyer-agent-keys/${encodeURIComponent(id)}/rotate`,
    input,
  );
  return data.data;
}

export async function revokeBuyerAgentKey(id: string) {
  await http.delete(`/buyer-agent-keys/${encodeURIComponent(id)}`);
}

export async function deleteBuyerAgentKey(id: string) {
  await http.delete(`/buyer-agent-keys/${encodeURIComponent(id)}/record`);
}
